import { describe, expect, it } from "vitest";

import type { FuelProduct } from "../../../lib/product-types";
import {
  catalogResultKey,
  countByFuelType,
  defaultCatalogFilters,
  filterProducts,
  hasActiveFilters,
  listBrandOptions,
  sortProducts,
  type CatalogFilterState,
} from "./catalog-filters";

const product = (overrides: Partial<FuelProduct> & Pick<FuelProduct, "id" | "name">): FuelProduct => ({
  slug: overrides.id,
  fuelType: "gel",
  caloriesKcal: 100,
  carbsGrams: 25,
  sodiumMg: 50,
  proteinGrams: 0,
  fatGrams: 0,
  ...overrides,
});

const products: FuelProduct[] = [
  product({ id: "a", name: "Gel 100", brand: "Maurten", fuelType: "gel", carbsGrams: 25, sodiumMg: 20, caloriesKcal: 100 }),
  product({ id: "b", name: "Drink Mix 320", brand: "Maurten", fuelType: "drink_mix", carbsGrams: 80, sodiumMg: 400, caloriesKcal: 320 }),
  product({ id: "c", name: "Barre amande", brand: " Mulebar ", fuelType: "bar", carbsGrams: 30, sodiumMg: 90, caloriesKcal: 160 }),
  product({ id: "d", name: "Banane", brand: null, fuelType: "real_food", carbsGrams: 27, sodiumMg: 1, caloriesKcal: 105 }),
];

const context = { selectedIds: new Set(["c"]), localIds: new Set(["d"]) };
const withFilters = (filters: Partial<CatalogFilterState>) => ({ ...defaultCatalogFilters, ...filters });

describe("catalog filters", () => {
  it("searches the name and the brand, case-insensitively", () => {
    expect(filterProducts(products, withFilters({ query: "maurten" }), context).map((p) => p.id)).toEqual(["a", "b"]);
    expect(filterProducts(products, withFilters({ query: "  BARRE " }), context).map((p) => p.id)).toEqual(["c"]);
  });

  it("combines type, brand, favourites and search", () => {
    const filters = withFilters({ fuelTypes: ["gel", "bar"], brands: ["maurten", "mulebar"] });
    expect(filterProducts(products, filters, context).map((p) => p.id)).toEqual(["a", "c"]);
    expect(filterProducts(products, { ...filters, favoritesOnly: true }, context).map((p) => p.id)).toEqual(["c"]);
    expect(filterProducts(products, { ...filters, query: "gel" }, context).map((p) => p.id)).toEqual(["a"]);
  });

  it("keeps local products in « Mes favoris »", () => {
    expect(filterProducts(products, withFilters({ favoritesOnly: true }), context).map((p) => p.id)).toEqual(["c", "d"]);
  });

  it("sorts by name, carbs, sodium and kcal in both directions", () => {
    expect(sortProducts(products, "nameAsc").map((p) => p.id)).toEqual(["d", "c", "b", "a"]);
    expect(sortProducts(products, "carbsDesc").map((p) => p.id)).toEqual(["b", "c", "d", "a"]);
    expect(sortProducts(products, "sodiumAsc").map((p) => p.id)).toEqual(["d", "a", "c", "b"]);
    expect(sortProducts(products, "kcalDesc")[0]?.id).toBe("b");
  });

  it("counts each facet without its own filter", () => {
    const filters = withFilters({ fuelTypes: ["gel"], brands: ["maurten"] });
    const typeCounts = countByFuelType(products, filters, context);
    expect(typeCounts.get("gel")).toBe(1);
    expect(typeCounts.get("drink_mix")).toBe(1);
    expect(typeCounts.get("bar")).toBeUndefined();

    const brands = listBrandOptions(products, filters, context);
    expect(brands).toEqual([
      { key: "maurten", label: "Maurten", count: 1 },
      { key: "mulebar", label: "Mulebar", count: 0 },
    ]);
  });

  it("reports active filters and a result key that ignores surrounding spaces", () => {
    expect(hasActiveFilters(defaultCatalogFilters)).toBe(false);
    expect(hasActiveFilters(withFilters({ favoritesOnly: true }))).toBe(true);
    expect(catalogResultKey(withFilters({ query: " Gel" }))).toBe(catalogResultKey(withFilters({ query: "gel " })));
  });
});
