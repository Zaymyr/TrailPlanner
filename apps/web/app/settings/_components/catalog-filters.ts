import type { FuelType } from "../../../lib/fuel-types";
import type { FuelProduct } from "../../../lib/product-types";

/** Products rendered per step; the shared catalog holds hundreds of entries. */
export const PRODUCT_PAGE_SIZE = 24;

export const catalogSortOptions = [
  "nameAsc",
  "nameDesc",
  "carbsDesc",
  "carbsAsc",
  "sodiumDesc",
  "sodiumAsc",
  "kcalDesc",
  "kcalAsc",
] as const;

export type CatalogSort = (typeof catalogSortOptions)[number];

const sortFields: Record<CatalogSort, { key: "name" | "carbsGrams" | "sodiumMg" | "caloriesKcal"; direction: "asc" | "desc" }> = {
  nameAsc: { key: "name", direction: "asc" },
  nameDesc: { key: "name", direction: "desc" },
  carbsDesc: { key: "carbsGrams", direction: "desc" },
  carbsAsc: { key: "carbsGrams", direction: "asc" },
  sodiumDesc: { key: "sodiumMg", direction: "desc" },
  sodiumAsc: { key: "sodiumMg", direction: "asc" },
  kcalDesc: { key: "caloriesKcal", direction: "desc" },
  kcalAsc: { key: "caloriesKcal", direction: "asc" },
};

export type CatalogFilterState = {
  query: string;
  fuelTypes: FuelType[];
  /** Normalized brand keys (see `normalizeBrand`). */
  brands: string[];
  /** « Mes favoris »: selected products and products created on this device. */
  favoritesOnly: boolean;
  sort: CatalogSort;
};

export const defaultCatalogFilters: CatalogFilterState = {
  query: "",
  fuelTypes: [],
  brands: [],
  favoritesOnly: false,
  sort: "nameAsc",
};

export const normalizeBrand = (brand: string | null | undefined) => (brand ?? "").trim().toLowerCase();

export type CatalogContext = {
  selectedIds: ReadonlySet<string>;
  localIds: ReadonlySet<string>;
};

type Facet = "fuelType" | "brand";

const matches = (product: FuelProduct, filters: CatalogFilterState, context: CatalogContext, ignore?: Facet) => {
  const query = filters.query.trim().toLowerCase();
  if (query) {
    const haystack = `${product.name} ${product.brand ?? ""}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (ignore !== "fuelType" && filters.fuelTypes.length > 0 && !filters.fuelTypes.includes(product.fuelType)) return false;
  if (ignore !== "brand" && filters.brands.length > 0 && !filters.brands.includes(normalizeBrand(product.brand))) return false;
  if (filters.favoritesOnly && !context.selectedIds.has(product.id) && !context.localIds.has(product.id)) return false;
  return true;
};

export const filterProducts = (products: FuelProduct[], filters: CatalogFilterState, context: CatalogContext) =>
  products.filter((product) => matches(product, filters, context));

export const sortProducts = (products: FuelProduct[], sort: CatalogSort) => {
  const { key, direction } = sortFields[sort];
  const sorted = [...products].sort((a, b) => {
    const valueA = a[key];
    const valueB = b[key];
    if (typeof valueA === "string" && typeof valueB === "string") {
      return valueA.localeCompare(valueB, undefined, { sensitivity: "base" });
    }
    if (typeof valueA === "number" && typeof valueB === "number") return valueA - valueB;
    return 0;
  });
  return direction === "asc" ? sorted : sorted.reverse();
};

/** Counts per fuel type among the products matching every other filter (faceted counts). */
export const countByFuelType = (products: FuelProduct[], filters: CatalogFilterState, context: CatalogContext) => {
  const counts = new Map<FuelType, number>();
  products.forEach((product) => {
    if (!matches(product, filters, context, "fuelType")) return;
    counts.set(product.fuelType, (counts.get(product.fuelType) ?? 0) + 1);
  });
  return counts;
};

export type BrandOption = { key: string; label: string; count: number };

/** Brands of the catalog, alphabetical, with counts among the products matching every other filter. */
export const listBrandOptions = (products: FuelProduct[], filters: CatalogFilterState, context: CatalogContext): BrandOption[] => {
  const options = new Map<string, BrandOption>();
  products.forEach((product) => {
    const key = normalizeBrand(product.brand);
    if (!key) return;
    const option = options.get(key) ?? { key, label: product.brand!.trim(), count: 0 };
    if (matches(product, filters, context, "brand")) option.count += 1;
    options.set(key, option);
  });
  return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
};

export const hasActiveFilters = (filters: CatalogFilterState) =>
  filters.query.trim() !== "" || filters.fuelTypes.length > 0 || filters.brands.length > 0 || filters.favoritesOnly;

/** Stable key of the result set: changes when the list itself changes (back to page one, entrance animation). */
export const catalogResultKey = (filters: CatalogFilterState) =>
  JSON.stringify([filters.query.trim().toLowerCase(), filters.fuelTypes, filters.brands, filters.favoritesOnly, filters.sort]);
