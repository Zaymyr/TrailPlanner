import { useCallback, useEffect, useMemo, useState } from 'react';

import { type BrandPromo, fetchBrandPromos, findBrandPromo, indexBrandPromos } from '../lib/brandPromos';

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { promos: BrandPromo[]; loadedAt: number } | null = null;
let inflight: Promise<BrandPromo[]> | null = null;

function loadBrandPromos() {
  if (cache && Date.now() - cache.loadedAt < CACHE_TTL_MS) return Promise.resolve(cache.promos);
  if (!inflight) {
    inflight = fetchBrandPromos()
      .then((promos) => {
        cache = { promos, loadedAt: Date.now() };
        return promos;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Partner brand promo codes shared by the catalog and the product sheet (module cache, 5 min). */
export function useBrandPromos() {
  const [promos, setPromos] = useState<BrandPromo[]>(() => cache?.promos ?? []);

  useEffect(() => {
    let active = true;
    void loadBrandPromos().then((next) => {
      if (active) setPromos(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const index = useMemo(() => indexBrandPromos(promos), [promos]);
  const findPromo = useCallback((brand: string | null | undefined) => findBrandPromo(index, brand), [index]);
  return { findPromo, hasPromos: promos.length > 0 };
}
