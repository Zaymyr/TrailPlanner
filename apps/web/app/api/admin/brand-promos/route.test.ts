import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DELETE, GET, PUT } from "./route";

const row = {
  brand: "1DEFY",
  promo_code: "PACE15",
  discount_label: "-15 %",
  description: null,
  website_url: "https://1defy.fr/",
  is_active: true,
  expires_at: null,
  updated_at: "2026-12-08T10:00:00.000Z",
};

const adminRequest = (url: string, init: { method?: string; body?: unknown } = {}) =>
  new NextRequest(url, {
    method: init.method ?? "GET",
    headers: { authorization: "Bearer admin-token", "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

const validBody = {
  brand: "1defy",
  promoCode: "PACE15",
  discountLabel: "-15 %",
  description: "",
  websiteUrl: "https://1defy.fr/",
  isActive: true,
  expiresAt: null,
};

describe("/api/admin/brand-promos", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists promo codes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([row])));
    const response = await GET(adminRequest("http://localhost/api/admin/brand-promos"));
    expect(response.status).toBe(200);
    expect((await response.json()).promos[0]).toMatchObject({ brand: "1DEFY", promoCode: "PACE15", isActive: true });
  });

  it("upserts with the stored brand spelling and the trusted admin id", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === "POST" ? Response.json([row]) : Response.json([{ brand: "1DEFY" }]),
      ),
    );
    const response = await PUT(adminRequest("http://localhost/api/admin/brand-promos", { method: "PUT", body: validBody }));
    expect(response.status).toBe(200);
    const post = vi.mocked(fetch).mock.calls.find((call) => call[1]?.method === "POST");
    expect(String(post?.[0])).toContain("on_conflict=brand");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      brand: "1DEFY",
      promo_code: "PACE15",
      description: null,
      updated_by: "99999999-9999-9999-9999-999999999999",
    });
  });

  it("rejects an invalid code before touching the database", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const response = await PUT(
      adminRequest("http://localhost/api/admin/brand-promos", { method: "PUT", body: { ...validBody, promoCode: "PACE 15" } }),
    );
    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("deletes one brand", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    const response = await DELETE(adminRequest("http://localhost/api/admin/brand-promos?brand=1DEFY", { method: "DELETE" }));
    expect(response.status).toBe(200);
    const deleteCall = vi.mocked(fetch).mock.calls.find((call) => call[1]?.method === "DELETE");
    expect(String(deleteCall?.[0])).toContain("brand_promo_codes?brand=eq.1DEFY");
  });
});

vi.mock("../../../../lib/http", () => ({ withSecurityHeaders: (response: Response) => response }));
vi.mock("../../../../lib/supabase", () => ({
  getSupabaseAnonConfig: () => ({ supabaseUrl: "https://supabase.example", supabaseAnonKey: "anon-key" }),
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://supabase.example", supabaseServiceRoleKey: "service-key" }),
  extractBearerToken: (header: string | null) => header?.replace(/^Bearer\s+/i, "") ?? null,
  fetchSupabaseUser: () => Promise.resolve({ id: "99999999-9999-9999-9999-999999999999", appMetadata: { role: "admin" } }),
  isAdminUser: () => true,
}));
