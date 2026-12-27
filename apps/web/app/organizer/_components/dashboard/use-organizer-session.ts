"use client";

import { useCallback, useMemo, useRef } from "react";

import { readStoredSession } from "../../../../lib/auth-storage";
import { useVerifiedSession } from "../../../hooks/useVerifiedSession";

/**
 * Session access for the organizer dashboard.
 *
 * `authHeaders` keeps the same identity while signed in (the dashboard remounts when the user
 * changes) and reads the current token when a request is built. A renewed token must never re-run a loading effect: it
 * would replace the text being typed with the last saved values.
 */
export function useOrganizerSession() {
  const { session, isLoading, refresh } = useVerifiedSession();
  const accessToken = session?.accessToken ?? null;
  const isAuthenticated = accessToken !== null;
  const accessTokenRef = useRef(accessToken);
  accessTokenRef.current = accessToken;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const authHeaders = useMemo((): Record<string, string> => {
    if (!isAuthenticated) return {};
    return {
      get Authorization() {
        return `Bearer ${accessTokenRef.current ?? ""}`;
      },
    };
  }, [isAuthenticated]);

  const getAccessToken = useCallback(() => accessTokenRef.current, []);

  /** `fetch` that renews the session and replays the request once when the token has expired. */
  const organizerFetch = useCallback(async (input: string, init: RequestInit = {}): Promise<Response> => {
    const response = await fetch(input, init);
    if (response.status !== 401) return response;
    if (!(await refreshRef.current({ afterCurrent: true }))) return response;
    const renewedToken = readStoredSession()?.accessToken;
    if (!renewedToken || init.signal?.aborted) return response;
    accessTokenRef.current = renewedToken;
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${renewedToken}`);
    return fetch(input, { ...init, headers });
  }, []);

  return { session, isLoading, isAuthenticated, authHeaders, getAccessToken, organizerFetch };
}
