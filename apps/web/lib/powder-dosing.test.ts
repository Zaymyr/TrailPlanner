import { describe, expect, it } from "vitest";

import { applyFuelProductPowderDoses } from "./powder-dosing";
import type { FuelProduct } from "./product-types";

const base = {
  slug: "p",
  fuelType: "drink_mix",
  caloriesKcal: 160,
  carbsGrams: 40,
  sodiumMg: 200,
  proteinGrams: 0,
  fatGrams: 0,
} as const;

const mix: FuelProduct = { ...base, id: "mix", name: "Mix", servingSizeGrams: 50 };
const noServing: FuelProduct = { ...base, id: "mix-2", name: "Mix 2", servingSizeGrams: null };
const gel: FuelProduct = { ...base, id: "gel", name: "Gel", fuelType: "gel", servingSizeGrams: 40 };

describe("applyFuelProductPowderDoses", () => {
  it("scales dosed powders only", () => {
    const products = [mix, noServing, gel];
    const [dosedMix, dosedNoServing, dosedGel] = applyFuelProductPowderDoses(products, { mix: 60, "mix-2": 60, gel: 80 });
    expect(dosedMix).toMatchObject({ carbsGrams: 48, sodiumMg: 240, caloriesKcal: 192 });
    expect(dosedNoServing).toBe(noServing);
    expect(dosedGel).toBe(gel);
  });

  it("returns the same list without doses", () => {
    const products = [mix];
    expect(applyFuelProductPowderDoses(products, undefined)).toBe(products);
  });
});
