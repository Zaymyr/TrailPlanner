import { z } from "zod";

/**
 * Brand products shown by the embeddable carb calculator (`?marque=` on the framed page):
 * the result is expressed as a mix of that brand's gels, bars and drink mix, each with a
 * buy link. Presentation only; it never changes the carbohydrate estimate.
 */

export const CARB_BRAND_FUEL_TYPES = ["gel", "drink_mix", "bar"] as const;
export type CarbBrandFuelType = (typeof CARB_BRAND_FUEL_TYPES)[number];

export const CARB_BRAND_PARAM = "marque";
export const CARB_BRAND_PRODUCTS_PARAM = "produits";
export const CARB_BRAND_PRODUCTS_API_PATH = "/api/carb-calculator/brand-products";

export const carbBrandProductSchema = z.object({
  slug: z.string(),
  name: z.string(),
  fuelType: z.enum(CARB_BRAND_FUEL_TYPES),
  carbsGrams: z.number().positive(),
  url: z.string().nullable(),
  imageUrl: z.string().nullable(),
});

export type CarbBrandProduct = z.infer<typeof carbBrandProductSchema>;

export const carbBrandProductsResponseSchema = z.object({
  brands: z.array(z.string()),
  brand: z.string().nullable(),
  products: z.array(carbBrandProductSchema),
});

export type CarbBrandProductsResponse = z.infer<typeof carbBrandProductsResponseSchema>;

export type CarbBrandMixLine = {
  product: CarbBrandProduct;
  count: number;
  carbsGrams: number;
};

export type CarbBrandMix = {
  lines: CarbBrandMixLine[];
  totalCarbs: number;
};

/** Share of the total given to each product type, renormalized over the types the brand has. */
const MIX_SHARES: Record<CarbBrandFuelType, number> = { gel: 0.4, drink_mix: 0.35, bar: 0.25 };

export const CARB_BRAND_UNIT_LABELS: Record<CarbBrandFuelType, { one: string; many: string }> = {
  gel: { one: "gel", many: "gels" },
  drink_mix: { one: "dose de boisson", many: "doses de boisson" },
  bar: { one: "barre", many: "barres" },
};

export const parseBrandParam = (value: string | null | undefined): string | null => {
  const brand = value?.trim() ?? "";
  return brand.length > 0 && brand.length <= 80 ? brand : null;
};

export const parseProductSlugsParam = (value: string | null | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((slug) => slug.trim())
    .filter((slug) => /^[a-z0-9-]{1,120}$/.test(slug))
    .slice(0, CARB_BRAND_FUEL_TYPES.length);

const isHttpsUrl = (value: string | null | undefined): value is string => {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

export const toSafeHttpsUrl = (value: string | null | undefined): string | null => (isHttpsUrl(value) ? value : null);

/**
 * One product per type. A slug chosen by the integrator wins; otherwise the brand's flagship
 * is the product page with the most variants (flavours share one page), first by name.
 */
export function pickBrandProducts(products: CarbBrandProduct[], preferredSlugs: string[] = []): CarbBrandProduct[] {
  return CARB_BRAND_FUEL_TYPES.flatMap((fuelType) => {
    const candidates = products.filter((product) => product.fuelType === fuelType);
    if (candidates.length === 0) return [];

    const preferred = preferredSlugs
      .map((slug) => candidates.find((product) => product.slug === slug))
      .find((product) => product !== undefined);
    if (preferred) return [preferred];

    const variantsByPage = new Map<string, number>();
    for (const product of candidates) {
      const page = product.url ?? product.slug;
      variantsByPage.set(page, (variantsByPage.get(page) ?? 0) + 1);
    }
    const [flagship] = [...candidates].sort(
      (a, b) =>
        (variantsByPage.get(b.url ?? b.slug) ?? 0) - (variantsByPage.get(a.url ?? a.slug) ?? 0) ||
        a.name.localeCompare(b.name, "fr"),
    );
    return [flagship];
  });
}

/** Whole units of each picked product that add up as close as possible to the total. */
export function buildBrandMix(totalCarbs: number, picked: CarbBrandProduct[]): CarbBrandMix | null {
  if (!Number.isFinite(totalCarbs) || totalCarbs <= 0 || picked.length === 0) return null;

  const shareSum = picked.reduce((sum, product) => sum + MIX_SHARES[product.fuelType], 0);
  // The first picked type (gels when the brand has some) absorbs the rounding of the others.
  const [adjuster, ...others] = picked;
  const counts = new Map<string, number>();
  let remaining = totalCarbs;

  for (const product of others) {
    const target = (totalCarbs * MIX_SHARES[product.fuelType]) / shareSum;
    const count = Math.round(target / product.carbsGrams);
    counts.set(product.slug, count);
    remaining -= count * product.carbsGrams;
  }
  counts.set(adjuster.slug, Math.max(0, Math.round(remaining / adjuster.carbsGrams)));

  let lines = picked
    .map((product) => {
      const count = counts.get(product.slug) ?? 0;
      return { product, count, carbsGrams: Math.round(count * product.carbsGrams) };
    })
    .filter((line) => line.count > 0);
  if (lines.length === 0) lines = [{ product: adjuster, count: 1, carbsGrams: Math.round(adjuster.carbsGrams) }];

  return { lines, totalCarbs: lines.reduce((sum, line) => sum + line.carbsGrams, 0) };
}

export const formatBrandMixCount = (line: CarbBrandMixLine): string => {
  const labels = CARB_BRAND_UNIT_LABELS[line.product.fuelType];
  return `${line.count} ${line.count > 1 ? labels.many : labels.one}`;
};
