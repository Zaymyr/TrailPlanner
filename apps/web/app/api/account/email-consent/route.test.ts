import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "./route";

const mocks = vi.hoisted(() => ({
  checkRateLimitAsync: vi.fn(),
  extractBearerToken: vi.fn(),
  fetchSupabaseUser: vi.fn(),
  getSupabaseAnonConfig: vi.fn(),
  fetchMarketingEmailConsent: vi.fn(),
  saveMarketingEmailConsent: vi.fn(),
  syncIdentifiedUserToResendContact: vi.fn(),
}));

const user = { id: "user-1", email: "ada@example.com", appMetadata: { provider: "email" } };
const access = {
  supabaseUrl: "https://supabase.example",
  supabaseKey: "anon-key",
  accessToken: "user-token",
  userId: "user-1",
};

const request = (method: "GET" | "PUT", body?: unknown) =>
  new NextRequest("http://localhost/api/account/email-consent", {
    method,
    headers: { authorization: "Bearer user-token", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("/api/account/email-consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSupabaseAnonConfig.mockReturnValue({ supabaseUrl: "https://supabase.example", supabaseAnonKey: "anon-key" });
    mocks.extractBearerToken.mockReturnValue("user-token");
    mocks.fetchSupabaseUser.mockResolvedValue(user);
    mocks.checkRateLimitAsync.mockResolvedValue({ allowed: true, remaining: 9 });
    mocks.syncIdentifiedUserToResendContact.mockResolvedValue({ status: "updated" });
  });

  it("returns the caller's consent", async () => {
    const consent = { optedIn: true, optedInAt: "2026-12-17T10:00:00Z", optedOutAt: null, prompted: true };
    mocks.fetchMarketingEmailConsent.mockResolvedValue(consent);

    const response = await GET(request("GET"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(consent);
    expect(mocks.fetchMarketingEmailConsent).toHaveBeenCalledWith(access);
  });

  it("rejects a request without a session", async () => {
    mocks.extractBearerToken.mockReturnValue(null);

    const response = await PUT(request("PUT", { optedIn: true, source: "web_settings" }));

    expect(response.status).toBe(401);
    expect(mocks.saveMarketingEmailConsent).not.toHaveBeenCalled();
  });

  it("refuses consent changes from anonymous users", async () => {
    mocks.fetchSupabaseUser.mockResolvedValue({ id: "guest", isAnonymous: true, appMetadata: { provider: "anonymous" } });

    const response = await PUT(request("PUT", { optedIn: true, source: "mobile_settings" }));

    expect(response.status).toBe(403);
    expect(mocks.saveMarketingEmailConsent).not.toHaveBeenCalled();
  });

  it("accepts a popup answer", async () => {
    const consent = { optedIn: false, optedInAt: null, optedOutAt: null, prompted: true };
    mocks.saveMarketingEmailConsent.mockResolvedValue(consent);

    const response = await PUT(request("PUT", { optedIn: false, source: "mobile_prompt" }));

    expect(response.status).toBe(200);
    expect(mocks.saveMarketingEmailConsent).toHaveBeenCalledWith(access, { optedIn: false, source: "mobile_prompt" });
  });

  it("rejects an unknown source", async () => {
    const response = await PUT(request("PUT", { optedIn: true, source: "web_signup" }));

    expect(response.status).toBe(400);
    expect(mocks.saveMarketingEmailConsent).not.toHaveBeenCalled();
  });

  it("saves the consent and re-subscribes the Resend contact explicitly", async () => {
    const consent = { optedIn: true, optedInAt: "2026-12-17T10:00:00Z", optedOutAt: null, prompted: true };
    mocks.saveMarketingEmailConsent.mockResolvedValue(consent);

    const response = await PUT(request("PUT", { optedIn: true, source: "web_settings" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(consent);
    expect(mocks.saveMarketingEmailConsent).toHaveBeenCalledWith(access, { optedIn: true, source: "web_settings" });
    expect(mocks.syncIdentifiedUserToResendContact).toHaveBeenCalledWith(user, { optedIn: true, explicit: true });
  });

  it("keeps a saved withdrawal when Resend fails", async () => {
    const consent = { optedIn: false, optedInAt: "2026-12-17T10:00:00Z", optedOutAt: "2026-12-17T11:00:00Z", prompted: true };
    mocks.saveMarketingEmailConsent.mockResolvedValue(consent);
    mocks.syncIdentifiedUserToResendContact.mockRejectedValue(new Error("Resend down"));

    const response = await PUT(request("PUT", { optedIn: false, source: "mobile_settings" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(consent);
  });

  it("reports a failed save", async () => {
    mocks.saveMarketingEmailConsent.mockResolvedValue(null);

    const response = await PUT(request("PUT", { optedIn: true, source: "web_settings" }));

    expect(response.status).toBe(502);
    expect(mocks.syncIdentifiedUserToResendContact).not.toHaveBeenCalled();
  });
});

vi.mock("../../../../lib/http", () => ({
  checkRateLimitAsync: mocks.checkRateLimitAsync,
  withSecurityHeaders: (response: Response) => response,
}));

vi.mock("../../../../lib/marketing-email-consent", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../lib/marketing-email-consent")>();
  return {
    ...original,
    fetchMarketingEmailConsent: mocks.fetchMarketingEmailConsent,
    saveMarketingEmailConsent: mocks.saveMarketingEmailConsent,
  };
});

vi.mock("../../../../lib/resend", () => ({
  syncIdentifiedUserToResendContact: mocks.syncIdentifiedUserToResendContact,
}));

vi.mock("../../../../lib/supabase", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../lib/supabase")>();
  return {
    ...original,
    extractBearerToken: mocks.extractBearerToken,
    fetchSupabaseUser: mocks.fetchSupabaseUser,
    getSupabaseAnonConfig: mocks.getSupabaseAnonConfig,
  };
});
