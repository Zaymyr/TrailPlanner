import { z } from "zod";

/**
 * Partner brand promo codes (table `brand_promo_codes`).
 * Admin manages one code per product brand; runners receive only the active,
 * non-expired codes through GET /api/brand-promos.
 */

const httpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => value.startsWith("https://") && !/\s/.test(value), "Use an HTTPS URL.");

export const promoCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{2,40}$/, "The code must be 2 to 40 letters, digits, - or _.");

const optionalText = (max: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((value) => (typeof value === "string" ? value.trim() : ""))
    .pipe(z.string().max(max))
    .transform((value) => value || null);

export const brandPromoSchema = z.object({
  brand: z.string(),
  promoCode: z.string(),
  discountLabel: z.string().nullable(),
  description: z.string().nullable(),
  websiteUrl: z.string(),
  isActive: z.boolean(),
  expiresAt: z.string().nullable(),
  updatedAt: z.string(),
});

export type BrandPromo = z.infer<typeof brandPromoSchema>;

export const brandPromoListResponseSchema = z.object({ promos: z.array(brandPromoSchema) });

export const brandPromoUpsertSchema = z.object({
  brand: z.string().trim().min(1, "Brand is required.").max(80),
  promoCode: promoCodeSchema,
  discountLabel: optionalText(16),
  description: optionalText(200),
  websiteUrl: httpsUrlSchema,
  isActive: z.boolean(),
  expiresAt: z
    .union([z.string().datetime({ offset: true }), z.literal(""), z.null(), z.undefined()])
    .transform((value) => value || null),
});

export type BrandPromoUpsert = z.infer<typeof brandPromoUpsertSchema>;

export const publicBrandPromoSchema = z.object({
  brand: z.string(),
  code: z.string(),
  discountLabel: z.string().nullable(),
  description: z.string().nullable(),
  url: httpsUrlSchema,
});

export type PublicBrandPromo = z.infer<typeof publicBrandPromoSchema>;

export const publicBrandPromosResponseSchema = z.object({ promos: z.array(publicBrandPromoSchema) });

export function normalizeBrandKey(brand: string | null | undefined) {
  return (brand ?? "").trim().toLocaleLowerCase("fr");
}

export function isBrandPromoLive(promo: Pick<BrandPromo, "isActive" | "expiresAt">, now = new Date()) {
  if (!promo.isActive) return false;
  if (!promo.expiresAt) return true;
  const expiresAt = new Date(promo.expiresAt);
  return Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() > now.getTime();
}

/** Indexes promos by normalized brand so catalog rows can look them up cheaply. */
export function indexBrandPromos(promos: PublicBrandPromo[]) {
  const map = new Map<string, PublicBrandPromo>();
  for (const promo of promos) {
    const key = normalizeBrandKey(promo.brand);
    if (key && !map.has(key)) map.set(key, promo);
  }
  return map;
}

export function findBrandPromo(index: Map<string, PublicBrandPromo>, brand: string | null | undefined) {
  const key = normalizeBrandKey(brand);
  return key ? index.get(key) ?? null : null;
}
