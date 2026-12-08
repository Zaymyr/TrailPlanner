import { describe, expect, it } from "vitest";

import { brandPromoUpsertSchema, findBrandPromo, indexBrandPromos, isBrandPromoLive } from "./brand-promos";

describe("brand promos", () => {
  it("matches a brand regardless of case and spaces", () => {
    const index = indexBrandPromos([
      { brand: "1DEFY", code: "PACE15", discountLabel: "-15 %", description: null, url: "https://1defy.fr/" },
    ]);
    expect(findBrandPromo(index, " 1defy ")?.code).toBe("PACE15");
    expect(findBrandPromo(index, "STAT")).toBeNull();
    expect(findBrandPromo(index, null)).toBeNull();
  });

  it("treats inactive or expired codes as not live", () => {
    const now = new Date("2026-12-08T12:00:00.000Z");
    expect(isBrandPromoLive({ isActive: false, expiresAt: null }, now)).toBe(false);
    expect(isBrandPromoLive({ isActive: true, expiresAt: null }, now)).toBe(true);
    expect(isBrandPromoLive({ isActive: true, expiresAt: "2026-12-01T00:00:00.000Z" }, now)).toBe(false);
    expect(isBrandPromoLive({ isActive: true, expiresAt: "2027-01-01T00:00:00.000Z" }, now)).toBe(true);
  });

  it("validates admin input", () => {
    const parsed = brandPromoUpsertSchema.parse({
      brand: " 1DEFY ",
      promoCode: "PACE15",
      discountLabel: " ",
      description: "Sur tout le site",
      websiteUrl: "https://1defy.fr/",
      isActive: true,
      expiresAt: "",
    });
    expect(parsed).toMatchObject({ brand: "1DEFY", discountLabel: null, expiresAt: null });
    expect(brandPromoUpsertSchema.safeParse({ ...parsed, promoCode: "BAD CODE" }).success).toBe(false);
    expect(brandPromoUpsertSchema.safeParse({ ...parsed, websiteUrl: "http://1defy.fr/" }).success).toBe(false);
  });
});
