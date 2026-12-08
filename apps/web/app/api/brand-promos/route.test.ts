import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

vi.mock("../../../lib/supabase", () => ({
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://db.example.com", supabaseServiceRoleKey: "service" }),
}));

vi.mock("../../../lib/organizer", () => ({ serviceHeaders: () => ({}) }));

describe("GET /api/brand-promos", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns only active, non-expired codes with the public fields", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          { brand: "1DEFY", promo_code: "PACE15", discount_label: "-15 %", description: null, website_url: "https://1defy.fr/" },
          { brand: "Broken", promo_code: "X1", discount_label: null, description: null, website_url: "http://broken.example/" },
        ]),
        { status: 200 },
      ),
    );

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      promos: [{ brand: "1DEFY", code: "PACE15", discountLabel: "-15 %", description: null, url: "https://1defy.fr/" }],
    });
    const url = String(vi.mocked(fetch).mock.calls[0]?.[0]);
    expect(url).toContain("is_active=eq.true");
    expect(url).toContain("expires_at.is.null");
    expect(response.headers.get("Vercel-CDN-Cache-Control")).toContain("max-age=300");
  });

  it("hides the configuration when the database read fails", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(new Response("nope", { status: 500 }));
    const response = await GET();
    expect(response.status).toBe(502);
  });
});
