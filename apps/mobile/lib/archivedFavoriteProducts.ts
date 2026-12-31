import type { PlanProduct } from '../components/plan-form/contracts';

export type FavoriteProductRow = {
  product_id: string;
  products: (PlanProduct & { is_archived?: boolean | null }) | null;
};

/** A product removed from the catalogue stays usable in the plans of the runners who had it as a favorite. */
export function addArchivedFavorites(catalog: PlanProduct[], favorites: FavoriteProductRow[]): PlanProduct[] {
  const archived = favorites.flatMap(({ products }) => {
    if (!products?.is_archived) return [];
    const { is_archived: _archived, ...product } = products;
    return [product as PlanProduct];
  });
  return archived.length > 0 ? [...catalog, ...archived] : catalog;
}
