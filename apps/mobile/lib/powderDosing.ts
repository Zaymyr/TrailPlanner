import type { PlanProduct } from '../components/plan-form/contracts';
import {
  applyPowderDoses,
  resolvePowderDoseGrams,
  scaleNutrient,
  type PowderDoses,
} from '../../../packages/shared/src/plan-timeline/powder-dosing';

/**
 * Returns the product map at the plan's powder doses (rule: packages/shared/src/plan-timeline/powder-dosing.ts).
 * Idempotent: a product already scaled carries `applied_powder_dose_g` and is left as is, so the
 * editor map can flow into summary/live builders that apply doses themselves.
 */
export function applyPlanProductPowderDoses(
  productMap: Record<string, PlanProduct>,
  doses: PowderDoses | null | undefined,
): Record<string, PlanProduct> {
  if (!doses || Object.keys(doses).length === 0) return productMap;
  const products = Object.values(productMap);
  const dosed = applyPowderDoses(products, doses, {
    id: (product) => product.id,
    fuelType: (product) => (product.applied_powder_dose_g != null ? null : product.fuel_type),
    servingSizeGrams: (product) => product.serving_size_g,
    scale: (product, ratio) => ({
      ...product,
      carbs_g: scaleNutrient(product.carbs_g, ratio),
      sodium_mg: scaleNutrient(product.sodium_mg, ratio),
      calories_kcal: scaleNutrient(product.calories_kcal, ratio),
      applied_powder_dose_g:
        resolvePowderDoseGrams(product.id, product.fuel_type, product.serving_size_g, doses) ?? undefined,
    }),
  });
  if (dosed === products || dosed.every((product, index) => product === products[index])) return productMap;
  return dosed.reduce<Record<string, PlanProduct>>((map, product) => {
    map[product.id] = product;
    return map;
  }, {});
}
