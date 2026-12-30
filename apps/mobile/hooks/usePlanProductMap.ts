import { useEffect, useMemo, useState } from 'react';

import type { PlanRow } from '../components/plans/types';
import { collectStoredPlanProductIds, type ReadinessProduct } from '../lib/planReadiness';
import { supabase } from '../lib/supabase';

/** Product nutrition shared by every list mount: products rarely change. */
const productNutritionCache = new Map<string, ReadinessProduct | null>();

/**
 * Loads carbs / sodium / fuel type of the products the listed plans use, so
 * the wristband applies the editor's gauge rule. `null` until loaded.
 */
export function usePlanProductMap(plans: readonly PlanRow[]): Record<string, ReadinessProduct> | null {
  const idsKey = useMemo(() => {
    const ids = new Set<string>();
    plans.forEach((plan) => collectStoredPlanProductIds(plan.planner_values).forEach((id) => ids.add(id)));
    return [...ids].sort().join(',');
  }, [plans]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const missing = idsKey ? idsKey.split(',').filter((id) => !productNutritionCache.has(id)) : [];
    if (missing.length === 0) {
      setLoadedKey(idsKey);
      return undefined;
    }
    void (async () => {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, fuel_type, carbs_g, sodium_mg, serving_size_g')
        .in('id', missing);
      if (cancelled || error) return;
      ((data ?? []) as ReadinessProduct[]).forEach((product) => productNutritionCache.set(product.id, product));
      // Unknown ids (deleted products) count as zero, like in the editor.
      missing.forEach((id) => {
        if (!productNutritionCache.has(id)) productNutritionCache.set(id, null);
      });
      setLoadedKey(idsKey);
    })();
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  return useMemo(() => {
    if (loadedKey !== idsKey) return null;
    const map: Record<string, ReadinessProduct> = {};
    productNutritionCache.forEach((product, id) => {
      if (product) map[id] = product;
    });
    return map;
  }, [idsKey, loadedKey]);
}
