import { applyPowderDoses, scaleNutrient, type PowderDoses } from "@trailplanner/shared";

import type { FuelProduct } from "./product-types";

/**
 * Applies the plan's powder doses (grams per unit) to web fuel products: every per-unit nutrient
 * of a dosed drink mix or electrolyte is scaled by dose / label serving weight. The rule itself
 * lives in packages/shared/src/plan-timeline/powder-dosing.ts.
 */
export function applyFuelProductPowderDoses(products: FuelProduct[], doses: PowderDoses | null | undefined): FuelProduct[] {
  return applyPowderDoses(products, doses, {
    id: (product) => product.id,
    fuelType: (product) => product.fuelType,
    servingSizeGrams: (product) => product.servingSizeGrams,
    scale: (product, ratio) => ({
      ...product,
      caloriesKcal: scaleNutrient(product.caloriesKcal, ratio) ?? 0,
      carbsGrams: scaleNutrient(product.carbsGrams, ratio) ?? 0,
      sodiumMg: scaleNutrient(product.sodiumMg, ratio) ?? 0,
      proteinGrams: scaleNutrient(product.proteinGrams, ratio) ?? 0,
      fatGrams: scaleNutrient(product.fatGrams, ratio) ?? 0,
    }),
  });
}
