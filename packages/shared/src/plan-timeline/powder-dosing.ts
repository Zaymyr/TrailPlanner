// Weight-based dosing of nutrition powders (decision "Poudres de nutrition calculées au poids",
// docs/context/DECISIONS.md). Pure TypeScript: bundled by Expo through relative imports.
//
// Model:
// - `products` stores nutrients per serving and, for powders, the serving weight in grams
//   (`serving_size_g`). A product is dosable by weight when its fuel type is a powder type and
//   that serving weight is known.
// - A plan stores one dose per powder product (`powderDoses[productId]`, grams per unit, i.e. per
//   flask or sachet mixed). Without a dose the label serving applies.
// - The dose scales every nutrient of one unit by `dose / serving_size_g`. Units stay whole for the
//   carryover rule: one flask mixed at the chosen dose is consumed entirely.

/** Fuel types sold as a powder to mix with water. */
export const POWDER_FUEL_TYPES = ['drink_mix', 'electrolyte'] as const;

/**
 * Allowed dose range, as a ratio of the label serving.
 * TODO: verify with maintainer — 0.25× to 3× is a first guess to block typing mistakes
 * (5 g or 500 g in a flask), not a nutrition rule.
 */
export const MIN_POWDER_DOSE_RATIO = 0.25;
export const MAX_POWDER_DOSE_RATIO = 3;

/** Grams added or removed per stepper press in the dose controls. */
export const POWDER_DOSE_STEP_GRAMS = 5;

export type PowderDoses = Record<string, number>;

export function isPowderFuelType(fuelType: string | null | undefined): boolean {
  return fuelType != null && (POWDER_FUEL_TYPES as readonly string[]).includes(fuelType);
}

export function isDosableByWeight(
  fuelType: string | null | undefined,
  servingSizeGrams: number | null | undefined,
): servingSizeGrams is number {
  return (
    isPowderFuelType(fuelType) &&
    typeof servingSizeGrams === 'number' &&
    Number.isFinite(servingSizeGrams) &&
    servingSizeGrams > 0
  );
}

export function clampPowderDoseGrams(doseGrams: number, servingSizeGrams: number): number {
  const min = Math.max(1, Math.ceil(servingSizeGrams * MIN_POWDER_DOSE_RATIO));
  const max = Math.floor(servingSizeGrams * MAX_POWDER_DOSE_RATIO);
  const rounded = Math.round(doseGrams);
  return Math.min(Math.max(rounded, min), Math.max(min, max));
}

/** Dose in grams per unit for a product: the plan dose when set, else the label serving. */
export function resolvePowderDoseGrams(
  productId: string,
  fuelType: string | null | undefined,
  servingSizeGrams: number | null | undefined,
  doses: PowderDoses | null | undefined,
): number | null {
  if (!isDosableByWeight(fuelType, servingSizeGrams)) return null;
  const stored = doses?.[productId];
  if (typeof stored !== 'number' || !Number.isFinite(stored) || stored <= 0) return servingSizeGrams;
  return clampPowderDoseGrams(stored, servingSizeGrams);
}

/** Nutrient multiplier for one unit of a product (1 when the product is not dosed by weight). */
export function getPowderDoseRatio(
  productId: string,
  fuelType: string | null | undefined,
  servingSizeGrams: number | null | undefined,
  doses: PowderDoses | null | undefined,
): number {
  const dose = resolvePowderDoseGrams(productId, fuelType, servingSizeGrams, doses);
  if (dose === null || !isDosableByWeight(fuelType, servingSizeGrams)) return 1;
  return dose / servingSizeGrams;
}

/**
 * Keeps only valid doses (finite, positive, whole grams). Range clamping needs the serving
 * weight and happens on read in `resolvePowderDoseGrams`. Returns undefined when nothing remains,
 * so plans without doses keep their former shape.
 */
export function sanitizePowderDoses(raw: unknown): PowderDoses | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw as Record<string, unknown>).flatMap(([productId, value]) => {
    const grams = typeof value === 'string' ? Number(value) : value;
    if (!productId || typeof grams !== 'number' || !Number.isFinite(grams) || grams <= 0) return [];
    return [[productId, Math.round(grams)] as const];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** Sets or clears (dose equal to the label serving, or null) one product dose. */
export function setPowderDose(
  doses: PowderDoses | null | undefined,
  productId: string,
  doseGrams: number | null,
  servingSizeGrams: number,
): PowderDoses | undefined {
  const next: PowderDoses = { ...(doses ?? {}) };
  if (doseGrams === null) {
    delete next[productId];
  } else {
    const clamped = clampPowderDoseGrams(doseGrams, servingSizeGrams);
    if (clamped === Math.round(servingSizeGrams)) delete next[productId];
    else next[productId] = clamped;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export type PowderDoseAccessor<T> = {
  id: (product: T) => string;
  fuelType: (product: T) => string | null | undefined;
  servingSizeGrams: (product: T) => number | null | undefined;
  /** Returns a copy of the product with every per-unit nutrient multiplied by `ratio`. */
  scale: (product: T, ratio: number) => T;
};

/**
 * Applies the plan doses to a product list. Products without a dose (or not dosable) are
 * returned unchanged, by reference, so memoized consumers do not recompute needlessly.
 */
export function applyPowderDoses<T>(
  products: T[],
  doses: PowderDoses | null | undefined,
  accessor: PowderDoseAccessor<T>,
): T[] {
  if (!doses || Object.keys(doses).length === 0) return products;
  return products.map((product) => {
    const ratio = getPowderDoseRatio(
      accessor.id(product),
      accessor.fuelType(product),
      accessor.servingSizeGrams(product),
      doses,
    );
    return ratio === 1 ? product : accessor.scale(product, ratio);
  });
}

/** Rounds a scaled nutrient for storage in a product-shaped object (0.1 precision). */
export function scaleNutrient(value: number | null | undefined, ratio: number): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return value ?? null;
  return Math.round(value * ratio * 10) / 10;
}
