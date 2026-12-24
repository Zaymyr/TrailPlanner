"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  SESSION_EMAIL_KEY,
  clearStoredSession,
  persistSessionToStorage,
  readStoredSession,
} from "../../lib/auth-storage";
import { readAccessTokenExpiry } from "../../lib/access-token-expiry";
import { clearRacePlannerStorage } from "../../lib/race-planner-storage";
import { defaultEntitlements, fetchEntitlements } from "../../lib/entitlements-client";
import type { UserEntitlements } from "../../lib/entitlements";

export type VerifiedSession = {
  id?: string;
  accessToken: string;
  refreshToken?: string;
  email?: string;
  role?: string;
  roles?: string[];
  isAnonymous?: boolean;
};

type SessionResponse = {
  user?: {
    id: string;
    email?: string;
    role?: string;
    roles?: string[];
    isAnonymous?: boolean;
  };
  access_token?: string;
  refresh_token?: string;
};

type VerifiedSessionContextValue = {
  session: VerifiedSession | null;
  isLoading: boolean;
  refresh: (options?: RefreshOptions) => Promise<boolean>;
  clearSession: () => void;
  entitlements: UserEntitlements;
  isEntitlementsLoading: boolean;
  refreshEntitlements: (accessToken: string) => Promise<void>;
};

type RefreshOptions = {
  afterCurrent?: boolean;
};

// Tab focus / visibility changes re-verify the session (two serverless calls:
// /api/auth/session + /api/entitlements) only when the last successful check is
// older than this. Explicit session updates, storage changes, the initial load and
// the periodic refresh are not throttled.
const FOCUS_REVERIFY_MIN_INTERVAL_MS = 5 * 60 * 1000;

const VerifiedSessionContext = createContext<VerifiedSessionContextValue | null>(null);
const RESEND_CONTACT_SYNCED_KEY_PREFIX = "trailplanner.resendContactSynced";
const SESSION_VERIFICATION_TIMEOUT_MS = 10_000;
// /api/auth/session renews a token only once Supabase rejects it: check just after its expiry,
// so an open form does not keep saving with a dead token until the next focus or interval.
const EXPIRY_RENEWAL_MARGIN_MS = 1_000;
const MAX_TIMEOUT_MS = 2_147_483_647;

const syncResendContactOnce = async (session: VerifiedSession): Promise<void> => {
  if (typeof window === "undefined") return;
  if (session.isAnonymous || !session.id || !session.email || !session.accessToken) return;

  const normalizedEmail = session.email.trim().toLowerCase();
  if (!normalizedEmail) return;

  const storageKey = `${RESEND_CONTACT_SYNCED_KEY_PREFIX}:${session.id}:${normalizedEmail}`;
  if (window.localStorage.getItem(storageKey)) return;

  try {
    const response = await fetch("/api/resend/contact", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
      },
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as { status?: string; reason?: string } | null;

    if (response.ok && payload?.reason !== "missing-config") {
      window.localStorage.setItem(storageKey, new Date().toISOString());
    }
  } catch (error) {
    console.error("Unable to sync Resend contact", error);
  }
};

const useVerifiedSessionState = (): VerifiedSessionContextValue => {
  const [session, setSession] = useState<VerifiedSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [entitlements, setEntitlements] = useState<UserEntitlements>(defaultEntitlements);
  const [isEntitlementsLoading, setIsEntitlementsLoading] = useState(false);
  const refreshInFlight = useRef<Promise<boolean> | null>(null);
  const hasInitialized = useRef(false);
  const lastVerified = useRef<{ accessToken: string; at: number } | null>(null);

  const clearSession = useCallback(() => {
    void fetch("/api/auth/signout", { method: "POST" }).catch(() => null);
    lastVerified.current = null;
    clearStoredSession();
    clearRacePlannerStorage();
    setSession(null);
    setEntitlements(defaultEntitlements);
    setIsLoading(false);
  }, []);

  const refreshEntitlements = useCallback(async (accessToken: string): Promise<void> => {
    setIsEntitlementsLoading(true);
    try {
      const result = await fetchEntitlements(accessToken);
      setEntitlements(result);
    } catch (error) {
      console.error("Unable to load entitlements", error);
      setEntitlements(defaultEntitlements);
    } finally {
      setIsEntitlementsLoading(false);
    }
  }, []);

  const refresh = useCallback(async (options: RefreshOptions = {}): Promise<boolean> => {
    if (refreshInFlight.current) {
      const currentRefresh = refreshInFlight.current;
      if (!options.afterCurrent) return currentRefresh;

      await currentRefresh;
      if (refreshInFlight.current) return refreshInFlight.current;
    }

    const task = Promise.resolve().then(async () => {
      if (!hasInitialized.current) {
        setIsLoading(true);
      }

      try {
        const stored = readStoredSession();

        if (!stored?.accessToken) {
          clearSession();
          return false;
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), SESSION_VERIFICATION_TIMEOUT_MS);
        let response: Response;
        try {
          response = await fetch("/api/auth/session", {
            headers: {
              Authorization: `Bearer ${stored.accessToken}`,
              ...(stored.refreshToken ? { "x-refresh-token": `Bearer ${stored.refreshToken}` } : {}),
            },
            cache: "no-store",
            signal: controller.signal,
          });
        } finally {
          window.clearTimeout(timeoutId);
        }

        if (!response.ok) {
          if (response.status === 401) {
            const latestStored = readStoredSession();
            if (latestStored?.accessToken === stored.accessToken) clearSession();
          } else {
            setIsLoading(false);
          }
          return false;
        }

        const data = (await response.json().catch(() => null)) as SessionResponse | null;
        const user = data?.user;
        const nextAccessToken = data?.access_token ?? stored.accessToken;
        const nextRefreshToken = data?.refresh_token ?? stored.refreshToken;
        const latestStored = readStoredSession();
        if (latestStored?.accessToken !== stored.accessToken) {
          return false;
        }

        if (
          (data?.access_token && data.access_token !== stored.accessToken) ||
          (data?.refresh_token && data.refresh_token !== stored.refreshToken)
        ) {
          persistSessionToStorage({
            accessToken: nextAccessToken,
            refreshToken: nextRefreshToken,
            email: user?.email ?? stored.email,
          });
        }

        const nextSession: VerifiedSession = {
          id: user?.id,
          accessToken: nextAccessToken,
          refreshToken: nextRefreshToken,
          email: user?.email ?? stored.email,
          role: user?.role,
          roles: user?.roles,
          isAnonymous: user?.isAnonymous,
        };

        setSession(nextSession);
        lastVerified.current = { accessToken: nextAccessToken, at: Date.now() };
        void syncResendContactOnce(nextSession);

        setIsLoading(false);
        void refreshEntitlements(nextAccessToken);
        return true;
      } catch (error) {
        console.error("Unable to verify session", error);
        setIsLoading(false);
        return false;
      } finally {
        hasInitialized.current = true;
      }
    });

    refreshInFlight.current = task;
    void task.then(
      () => {
        if (refreshInFlight.current === task) refreshInFlight.current = null;
      },
      () => {
        if (refreshInFlight.current === task) refreshInFlight.current = null;
      },
    );
    return task;
  }, [clearSession, refreshEntitlements]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const refreshIfStale = () => {
      const verified = lastVerified.current;
      const stored = readStoredSession();
      if (
        verified &&
        stored?.accessToken === verified.accessToken &&
        Date.now() - verified.at < FOCUS_REVERIFY_MIN_INTERVAL_MS
      ) {
        return;
      }
      void refresh();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshIfStale();
      }
    };

    const handleFocus = () => {
      refreshIfStale();
    };

    const handleSessionUpdated = () => {
      void refresh({ afterCurrent: true });
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key && ![ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, SESSION_EMAIL_KEY].includes(event.key)) {
        return;
      }

      const stored = readStoredSession();
      if (!stored?.accessToken) {
        clearSession();
        return;
      }

      void refresh();
    };

    window.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("trailplanner:session-updated", handleSessionUpdated);

    const refreshInterval = window.setInterval(() => {
      void refresh();
    }, 30 * 60 * 1000);

    return () => {
      window.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("trailplanner:session-updated", handleSessionUpdated);
      window.clearInterval(refreshInterval);
    };
  }, [clearSession, refresh]);

  const accessToken = session?.accessToken;
  useEffect(() => {
    const expiresAt = accessToken ? readAccessTokenExpiry(accessToken) : null;
    if (expiresAt === null) return;
    const delay = Math.min(Math.max(expiresAt - Date.now() + EXPIRY_RENEWAL_MARGIN_MS, 0), MAX_TIMEOUT_MS);
    const timer = window.setTimeout(() => void refresh(), delay);
    return () => window.clearTimeout(timer);
  }, [accessToken, refresh]);

  return { session, isLoading, refresh, clearSession, entitlements, isEntitlementsLoading, refreshEntitlements };
};

export const VerifiedSessionProvider = ({ children }: { children: ReactNode }) => {
  const value = useVerifiedSessionState();
  return <VerifiedSessionContext.Provider value={value}>{children}</VerifiedSessionContext.Provider>;
};

export const useVerifiedSession = () => {
  const context = useContext(VerifiedSessionContext);
  if (!context) {
    throw new Error("useVerifiedSession must be used within a VerifiedSessionProvider");
  }
  return context;
};
