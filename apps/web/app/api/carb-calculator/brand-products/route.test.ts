import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

vi.mock("../../../../lib/supabase", () => ({
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://db.example.com", supabaseServiceRoleKey: "service" }),
}));

vi.mock("../../../../lib/organizer", () => ({ serviceHeaders: () => ({}) }));

const rows = [
  { slug: "1defy-gel", name: "Gel", brand: "1DEFY", fuel_type: "gel", carbs_g: "31", product_url: "https://www.1defy.fr/gel/", image_url: null },
  { slug: "1defy-bar", name: "Barre", brand: "1DEFY", fuel_type: "bar", carbs_g: 23, product_url: "javascript:alert(1)", image_url: "http://x.example/a.png" },
  { slug: "baouw-gel", name: "Gel", brand: "Baouw", fuel_type: "gel", carbs_g: 30, product_url: null, image_url: null },
];

const mockRows = () =>
  vi.spyOn(global, "fetch").mockResolvedValueOnce(new Response(JSON.stringify(rows), { status: 200 }));

describe("GET /api/carb-calculator/brand-products", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists only brands without a brand parameter", async () => {
    mockRows();
    const response = await GET(new Request("https://pace-yourself.com/api/carb-calculator/brand-products"));
    expect(await response.json()).toEqual({ brands: ["1DEFY", "Baouw"], brand: null, products: [] });
    const url = String(vi.mocked(fetch).mock.calls[0]?.[0]);
    expect(url).toContain("is_official=eq.true");
    expect(url).toContain("is_live=eq.true");
    expect(url).toContain("fuel_type=in.(gel,drink_mix,bar)");
    expect(response.headers.get("Vercel-CDN-Cache-Control")).toContain("max-age=300");
  });

  it("matches the brand case-insensitively in memory and drops unsafe links", async () => {
    mockRows();
    const response = await GET(new Request("https://pace-yourself.com/api/carb-calculator/brand-products?marque=1defy"));
    const body = await response.json();
    expect(body.brand).toBe("1DEFY");
    expect(body.products).toEqual([
      { slug: "1defy-gel", name: "Gel", fuelType: "gel", carbsGrams: 31, url: "https://www.1defy.fr/gel/", imageUrl: null },
      { slug: "1defy-bar", name: "Barre", fuelType: "bar", carbsGrams: 23, url: null, imageUrl: null },
    ]);
    expect(String(vi.mocked(fetch).mock.calls[0]?.[0])).not.toContain("1defy");
  });

  it("returns no product for an unknown brand and hides database failures", async () => {
    mockRows();
    const unknown = await GET(new Request("https://pace-yourself.com/api/carb-calculator/brand-products?marque=Nope"));
    expect((await unknown.json()).products).toEqual([]);

    vi.spyOn(global, "fetch").mockResolvedValueOnce(new Response("nope", { status: 500 }));
    const failed = await GET(new Request("https://pace-yourself.com/api/carb-calculator/brand-products"));
    expect(failed.status).toBe(502);
  });
});
