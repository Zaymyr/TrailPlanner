import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { PlanFormValues, PlanProduct, PlanTarget } from './contracts';
import { addArchivedFavorites, type FavoriteProductRow } from '../../lib/archivedFavoriteProducts';
import { applyPlanProductPowderDoses } from '../../lib/powderDosing';

export type PlanProductsBootstrap = {
  allProducts: PlanProduct[];
  favoriteProductIds: Set<string>;
};

type Args = {
  values: PlanFormValues;
  initialData?: PlanProductsBootstrap | null;
};

function buildProductMap(products: PlanProduct[]) {
  return products.reduce<Record<string, PlanProduct>>((map, product) => {
    map[product.id] = product;
    return map;
  }, {});
}

const PLAN_PRODUCT_COLUMNS =
  'id, name, brand, image_url, fuel_type, carbs_g, sodium_mg, calories_kcal, created_by, is_official, serving_size_g';

export async function loadPlanProductsBootstrap(userId: string | null | undefined): Promise<PlanProductsBootstrap> {
  const [productsResult, favoriteRowsResult] = await Promise.all([
    supabase
      .from('products')
      .select(PLAN_PRODUCT_COLUMNS)
      .eq('is_live', true)
      .eq('is_archived', false)
      .order('name'),
    userId
      ? supabase
          .from('user_favorite_products')
          .select(`product_id, products(${PLAN_PRODUCT_COLUMNS}, is_archived)`)
          .eq('user_id', userId)
      : Promise.resolve({ data: [] }),
  ]);

  const favoriteRows = (favoriteRowsResult.data ?? []) as unknown as FavoriteProductRow[];

  return {
    allProducts: addArchivedFavorites((productsResult.data ?? []) as PlanProduct[], favoriteRows),
    favoriteProductIds: new Set(favoriteRows.map((row) => row.product_id)),
  };
}

export function usePlanProducts({ values, initialData }: Args) {
  const [productMap, setProductMap] = useState<Record<string, PlanProduct>>(() =>
    buildProductMap(initialData?.allProducts ?? []),
  );
  const [allProducts, setAllProducts] = useState<PlanProduct[]>(() => initialData?.allProducts ?? []);
  const [favoriteProductIds, setFavoriteProductIds] = useState<Set<string>>(
    () => new Set(initialData?.favoriteProductIds ?? []),
  );
  const [productsLoading, setProductsLoading] = useState(!initialData);
  const [pickerTarget, setPickerTarget] = useState<PlanTarget | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSort, setPickerSort] = useState<'name' | 'carbs' | 'sodium'>('name');

  useEffect(() => {
    let cancelled = false;

    if (initialData) {
      setAllProducts(initialData.allProducts);
      setProductMap(buildProductMap(initialData.allProducts));
      setFavoriteProductIds(new Set(initialData.favoriteProductIds));
      setProductsLoading(false);
      return () => {
        cancelled = true;
      };
    }

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const nextData = await loadPlanProductsBootstrap(user?.id ?? null);

      if (cancelled) return;

      setAllProducts(nextData.allProducts);
      setProductMap(buildProductMap(nextData.allProducts));
      setFavoriteProductIds(new Set(nextData.favoriteProductIds));
      setProductsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [initialData]);

  const pickerSearchLower = pickerSearch.trim().toLowerCase();
  const filteredAllProducts = useMemo(() => {
    const filtered = allProducts.filter(
      (product) =>
        pickerSearchLower === '' ||
        product.name.toLowerCase().includes(pickerSearchLower) ||
        (product.brand ?? '').toLowerCase().includes(pickerSearchLower),
    );

    return [...filtered].sort((left, right) => {
      if (pickerSort === 'carbs') {
        const leftCarbs = left.carbs_g ?? 0;
        const rightCarbs = right.carbs_g ?? 0;
        if (rightCarbs !== leftCarbs) return rightCarbs - leftCarbs;
      }

      if (pickerSort === 'sodium') {
        const leftSodium = left.sodium_mg ?? 0;
        const rightSodium = right.sodium_mg ?? 0;
        if (rightSodium !== leftSodium) return rightSodium - leftSodium;
      }

      return left.name.localeCompare(right.name, 'fr', { sensitivity: 'base' });
    });
  }, [allProducts, pickerSearchLower, pickerSort]);
  const pickerFavorites = useMemo(
    () => filteredAllProducts.filter((product) => favoriteProductIds.has(product.id)),
    [favoriteProductIds, filteredAllProducts],
  );
  const currentSupplyIds = useMemo(
    () =>
      pickerTarget !== null
        ? new Set(
            (pickerTarget === 'start' ? values.startSupplies ?? [] : values.aidStations[pickerTarget]?.supplies ?? []).map(
              (supply) => supply.productId,
            ),
          )
        : new Set<string>(),
    [pickerTarget, values.aidStations, values.startSupplies],
  );

  const openPicker = (target: PlanTarget) => {
    setPickerSearch('');
    setPickerSort('name');
    setPickerTarget(target);
  };

  // Nutrition computations read products at the plan's powder doses; `labelProductMap` keeps
  // the label-serving values for the dose controls.
  const dosedProductMap = useMemo(
    () => applyPlanProductPowderDoses(productMap, values.powderDoses),
    [productMap, values.powderDoses],
  );

  return {
    productMap: dosedProductMap,
    labelProductMap: productMap,
    allProducts,
    favoriteProductIds,
    setFavoriteProductIds,
    productsLoading,
    pickerTarget,
    setPickerTarget,
    pickerSearch,
    setPickerSearch,
    pickerSort,
    setPickerSort,
    filteredAllProducts,
    pickerFavorites,
    currentSupplyIds,
    openPicker,
  };
}
