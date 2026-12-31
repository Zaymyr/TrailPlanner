import { describe, expect, it } from 'vitest';

import type { PlanProduct } from '../components/plan-form/contracts';
import { addArchivedFavorites } from './archivedFavoriteProducts';

const product = (id: string) => ({ id, name: id, fuel_type: 'gel', carbs_g: 25, sodium_mg: 50 }) as unknown as PlanProduct;

describe('addArchivedFavorites', () => {
  it('adds only the favorites that left the catalogue', () => {
    const catalog = [product('live')];
    const result = addArchivedFavorites(catalog, [
      { product_id: 'live', products: { ...product('live'), is_archived: false } },
      { product_id: 'archived', products: { ...product('archived'), is_archived: true } },
      { product_id: 'unreadable', products: null },
    ]);

    expect(result).toEqual([product('live'), product('archived')]);
  });
});
