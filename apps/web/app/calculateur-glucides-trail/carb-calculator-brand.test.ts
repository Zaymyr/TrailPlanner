import { describe, expect, it } from "vitest";

import {
  buildBrandMix,
  formatBrandMixCount,
  parseBrandParam,
  parseProductSlugsParam,
  pickBrandProducts,
  toSafeHttpsUrl,
  type CarbBrandProduct,
} from "../../lib/carb-calculator-brand";

const product = (overrides: Partial<CarbBrandProduct> & Pick<CarbBrandProduct, "slug" | "fuelType" | "carbsGrams">) => ({
  name: overrides.slug,
  url: `https://brand.example/${overrides.slug}`,
  imageUrl: null,
  ...overrides,
});

const gelCitron = product({ slug: "gel-citron", fuelType: "gel", carbsGrams: 31, url: "https://brand.example/gel" });
const gelCola = product({ slug: "gel-cola", fuelType: "gel", carbsGrams: 31, url: "https://brand.example/gel" });
const gelBooster = product({ slug: "a-gel-booster", fuelType: "gel", carbsGrams: 26 });
const drink = product({ slug: "boisson", fuelType: "drink_mix", carbsGrams: 30 });
const bar = product({ slug: "barre", fuelType: "bar", carbsGrams: 23 });
const catalog = [gelBooster, gelCitron, gelCola, drink, bar];

describe("carb calculator brand products", () => {
  it("picks one product per type, flagship page first", () => {
    expect(pickBrandProducts(catalog).map((item) => item.slug)).toEqual(["gel-citron", "boisson", "barre"]);
  });

  it("lets the integrator choose a product by slug and ignores unknown slugs", () => {
    expect(pickBrandProducts(catalog, ["nope", "a-gel-booster"]).map((item) => item.slug)).toEqual([
      "a-gel-booster",
      "boisson",
      "barre",
    ]);
    expect(pickBrandProducts([bar]).map((item) => item.slug)).toEqual(["barre"]);
  });

  it("builds a whole-unit mix close to the total", () => {
    const mix = buildBrandMix(360, pickBrandProducts(catalog))!;
    expect(mix.lines.map((line) => [line.product.slug, line.count])).toEqual([
      ["gel-citron", 5],
      ["boisson", 4],
      ["barre", 4],
    ]);
    expect(Math.abs(mix.totalCarbs - 360)).toBeLessThanOrEqual(16);
    expect(formatBrandMixCount(mix.lines[0])).toBe("5 gels");
    expect(formatBrandMixCount({ product: drink, count: 1, carbsGrams: 30 })).toBe("1 dose de boisson");
  });

  it("never returns an empty mix for a small total and none without total or product", () => {
    const mix = buildBrandMix(20, pickBrandProducts(catalog))!;
    expect(mix.lines).toHaveLength(1);
    expect(mix.lines[0].count).toBe(1);
    expect(buildBrandMix(0, [gelCitron])).toBeNull();
    expect(buildBrandMix(100, [])).toBeNull();
  });

  it("sanitizes query parameters and links", () => {
    expect(parseBrandParam(" 1DEFY ")).toBe("1DEFY");
    expect(parseBrandParam("")).toBeNull();
    expect(parseBrandParam("x".repeat(81))).toBeNull();
    expect(parseProductSlugsParam("gel-citron, boisson,BAD SLUG,barre,extra")).toEqual(["gel-citron", "boisson", "barre"]);
    expect(toSafeHttpsUrl("https://www.1defy.fr/produit/gel/")).toBe("https://www.1defy.fr/produit/gel/");
    expect(toSafeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(toSafeHttpsUrl("http://insecure.example/")).toBeNull();
  });
});
