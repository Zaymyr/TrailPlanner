"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import { BrandPromoNotice, useBrandPromos } from "../../../components/products/BrandPromo";
import { EmptyState } from "../../../components/ui/EmptyState";
import { readStoredSession } from "../../../lib/auth-storage";
import type { PublicBrandPromo } from "../../../lib/brand-promos";
import { defaultEntitlements, fetchEntitlements } from "../../../lib/entitlements-client";
import { readLocalProducts } from "../../../lib/local-products";
import { mapProductToSelection } from "../../../lib/product-preferences";
import { fuelProductSchema, type FuelProduct } from "../../../lib/product-types";
import { fetchUserProfile, updateUserProfile } from "../../../lib/profile-client";
import { useProductSelection } from "../../hooks/useProductSelection";
import { useI18n } from "../../i18n-provider";
import { AddProductDrawer } from "./AddProductDrawer";
import { CatalogFilters } from "./CatalogFilters";
import { FieldError } from "./FieldError";
import { ProductCard } from "./ProductCard";
import { SelectionBar } from "./SelectionBar";
import {
  catalogResultKey,
  countByFuelType,
  defaultCatalogFilters,
  filterProducts,
  hasActiveFilters,
  listBrandOptions,
  PRODUCT_PAGE_SIZE,
  sortProducts,
  type CatalogFilterState,
} from "./catalog-filters";

const productListSchema = z.object({ products: z.array(fuelProductSchema) });
const baseButtonClass =
  "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const outlineButtonClass = "border border-border bg-card text-brand hover:border-brand-border hover:bg-brand-surface";
const primaryButtonClass = "bg-brand text-brand-foreground shadow-sm hover:bg-brand-light";
const gridClass = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4";

/** Runner nutrition catalogue (`/settings`): filterable card grid; selected products feed the race planner. */
export function ProductCatalog() {
  const { t, locale } = useI18n();
  const copy = t.productSettings;
  // Read after mount only: the server has no localStorage, so reading it during the first render made the
  // signed-in client HTML differ from the server HTML (React hydration errors #418 / #423).
  const [session, setSession] = useState<ReturnType<typeof readStoredSession>>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  // Fetched as before; not read by the catalog yet.
  const [, setEntitlements] = useState(defaultEntitlements);
  const { selectedProducts, replaceSelection } = useProductSelection();
  const [filters, setFilters] = useState<CatalogFilterState>(defaultCatalogFilters);
  const [visibleCount, setVisibleCount] = useState(PRODUCT_PAGE_SIZE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const queryClient = useQueryClient();
  const { findPromo } = useBrandPromos();
  const [promoNotice, setPromoNotice] = useState<PublicBrandPromo | null>(null);

  useEffect(() => {
    setSession(readStoredSession());
    setSessionChecked(true);
  }, []);

  useEffect(() => {
    if (!session?.accessToken) return;
    const abortController = new AbortController();
    fetchEntitlements(session.accessToken, abortController.signal)
      .then(setEntitlements)
      .catch(() => {});
    return () => abortController.abort();
  }, [session?.accessToken]);

  const productsQuery = useQuery({
    queryKey: ["products", session?.accessToken ?? "local"],
    // Wait for the stored session so a signed-in runner does not load the anonymous catalogue first.
    enabled: sessionChecked,
    queryFn: async () => {
      const localProducts = readLocalProducts();

      const response = await fetch("/api/products", {
        headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : undefined,
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        if (localProducts.length > 0) {
          return localProducts;
        }
        const message = (data as { message?: string } | null)?.message ?? copy.errors.loadFailed;
        throw new Error(message);
      }

      const parsed = productListSchema.safeParse(data);

      if (!parsed.success) {
        if (localProducts.length > 0) {
          return localProducts;
        }
        throw new Error(copy.errors.loadFailed);
      }

      const merged = new Map(parsed.data.products.map((product) => [product.id, product]));
      localProducts.forEach((product) => {
        if (!merged.has(product.id)) {
          merged.set(product.id, product);
        }
      });
      return Array.from(merged.values());
    },
  });

  const productLoadError =
    productsQuery.error instanceof Error ? productsQuery.error.message : productsQuery.error ? copy.errors.loadFailed : null;

  const profileQuery = useQuery({
    queryKey: ["profile", session?.accessToken],
    enabled: Boolean(session?.accessToken),
    queryFn: async () => {
      if (!session?.accessToken) {
        throw new Error(copy.errors.missingSession);
      }
      return fetchUserProfile(session.accessToken);
    },
    staleTime: 60_000,
    onSuccess: (profile) => {
      replaceSelection(profile.favoriteProducts.map((product) => mapProductToSelection(product)));
      queryClient.setQueryData(["profile", session?.accessToken], profile);
    },
  });

  const favoritesLoadError =
    profileQuery.error instanceof Error ? profileQuery.error.message : profileQuery.error ? copy.errors.loadFailed : null;

  const updateFavoritesMutation = useMutation({
    mutationFn: async (productIds: string[]) => {
      if (!session?.accessToken) {
        throw new Error(copy.errors.missingSession);
      }

      return updateUserProfile(session.accessToken, { favoriteProductIds: productIds });
    },
    onSuccess: (profile) => {
      setSelectionError(null);
      replaceSelection(profile.favoriteProducts.map((product) => mapProductToSelection(product)));
      queryClient.setQueryData(["profile", session?.accessToken], profile);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : copy.errors.loadFailed;
      setSelectionError(message);
    },
  });

  const handleToggle = (product: FuelProduct) => {
    setSelectionError(null);
    const isSelected = selectedProducts.some((item) => item.id === product.id);

    const nextSelection = isSelected
      ? selectedProducts.filter((item) => item.id !== product.id)
      : [...selectedProducts, mapProductToSelection(product)];

    const previousSelection = selectedProducts;
    replaceSelection(nextSelection);
    if (!isSelected) {
      const promo = findPromo(product.brand);
      if (promo) setPromoNotice(promo);
    }

    if (session?.accessToken) {
      updateFavoritesMutation.mutate(nextSelection.map((item) => item.id), {
        onError: () => replaceSelection(previousSelection),
      });
    }
  };

  const handleCreated = (product: FuelProduct) => {
    if (!session?.accessToken) {
      queryClient.setQueryData(["products", "local"], (current) => {
        const list = Array.isArray(current) ? current : [];
        return [product, ...list.filter((item) => item.id !== product.id)];
      });
    } else {
      void productsQuery.refetch();
    }
    handleToggle(product);
  };

  // False until the stored session is read, so signed-in runners never see the sign-in CTA flash.
  const authMissing = sessionChecked && !session?.accessToken;
  const productList = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);

  const localProductIds = useMemo(
    () => new Set(readLocalProducts().map((p) => p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [productsQuery.data]
  );
  const selectedIds = useMemo(() => new Set(selectedProducts.map((item) => item.id)), [selectedProducts]);
  const filterContext = useMemo(() => ({ selectedIds, localIds: localProductIds }), [localProductIds, selectedIds]);

  const sortedProducts = useMemo(
    () => sortProducts(filterProducts(productList, filters, filterContext), filters.sort),
    [filterContext, filters, productList]
  );
  const fuelTypeCounts = useMemo(() => countByFuelType(productList, filters, filterContext), [filterContext, filters, productList]);
  const brandOptions = useMemo(() => listBrandOptions(productList, filters, filterContext), [filterContext, filters, productList]);

  // Back to the first page whenever the list itself changes (search, filters, sort).
  const resultKey = catalogResultKey(filters);
  useEffect(() => {
    setVisibleCount(PRODUCT_PAGE_SIZE);
  }, [resultKey]);

  const visibleProducts = sortedProducts.slice(0, visibleCount);
  const remainingCount = sortedProducts.length - visibleProducts.length;
  const isLoading = productsQuery.isLoading;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-28">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{copy.eyebrow}</p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">{copy.title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{copy.description}</p>
        </div>
        <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
          <Link href="/race-planner" className={`${baseButtonClass} ${outlineButtonClass}`}>
            {copy.actions.openPlanner}
          </Link>
          {authMissing && (
            <Link href="/sign-in" className={`${baseButtonClass} ${outlineButtonClass}`}>
              {copy.signInCta}
            </Link>
          )}
          <button type="button" onClick={() => setDrawerOpen(true)} className={`${baseButtonClass} ${primaryButtonClass}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-4 w-4">
              <path d="M12 5v14M5 12h14" />
            </svg>
            {copy.catalog.addProduct}
          </button>
        </div>
      </header>

      {authMissing && (
        <p className="rounded-xl border border-pace-semantic-warning/40 bg-pace-semantic-warningSurface px-4 py-3 text-sm text-foreground">
          {copy.localNotice}
        </p>
      )}

      <CatalogFilters
        filters={filters}
        onChange={setFilters}
        fuelTypeCounts={fuelTypeCounts}
        brandOptions={brandOptions}
        resultCount={sortedProducts.length}
        locale={locale}
        copy={copy}
        onRefresh={() => void productsQuery.refetch()}
        refreshing={productsQuery.status === "pending"}
      />

      <section aria-labelledby="product-list-title" aria-busy={isLoading} className="flex flex-col gap-4">
        <h2 id="product-list-title" className="sr-only">
          {copy.listTitle}
        </h2>
        {selectionError && <FieldError>{selectionError}</FieldError>}
        {favoritesLoadError && <FieldError>{favoritesLoadError}</FieldError>}
        {productLoadError && <FieldError>{productLoadError}</FieldError>}

        {isLoading ? (
          <ul aria-hidden="true" className={gridClass}>
            {Array.from({ length: 8 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </ul>
        ) : null}
        {isLoading ? <p className="sr-only">{copy.loading}</p> : null}

        {!isLoading && sortedProducts.length === 0 ? (
          <EmptyState
            className="py-16"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-10 w-10">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5M8.5 11h5" />
              </svg>
            }
            title={hasActiveFilters(filters) ? copy.catalog.emptyTitle : copy.catalog.emptyCatalogTitle}
            description={hasActiveFilters(filters) ? copy.catalog.emptyDescription : copy.catalog.emptyCatalogDescription}
            action={
              <>
                {hasActiveFilters(filters) ? (
                  <button
                    type="button"
                    onClick={() => setFilters({ ...defaultCatalogFilters, sort: filters.sort })}
                    className={`${baseButtonClass} ${outlineButtonClass}`}
                  >
                    {copy.catalog.clearAll}
                  </button>
                ) : null}
                <button type="button" onClick={() => setDrawerOpen(true)} className={`${baseButtonClass} ${primaryButtonClass}`}>
                  {copy.catalog.addProduct}
                </button>
              </>
            }
          />
        ) : null}

        {visibleProducts.length > 0 ? (
          // Re-keyed on the result set so a new search or filter replays the staggered entrance.
          <ul key={resultKey} className={gridClass}>
            {visibleProducts.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                locale={locale}
                selected={selectedIds.has(product.id)}
                promo={findPromo(product.brand)}
                copy={copy}
                onToggle={handleToggle}
                onPromo={setPromoNotice}
                staggerIndex={index % PRODUCT_PAGE_SIZE}
              />
            ))}
          </ul>
        ) : null}

        {remainingCount > 0 && (
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + PRODUCT_PAGE_SIZE)}
            className={`${baseButtonClass} ${outlineButtonClass} mx-auto w-full max-w-sm rounded-full`}
          >
            {copy.showMore.replace("{count}", String(remainingCount))}
          </button>
        )}
      </section>

      <SelectionBar
        count={selectedProducts.length}
        copy={copy.selectionBar}
        notice={promoNotice ? <BrandPromoNotice promo={promoNotice} copy={copy.promo} onClose={() => setPromoNotice(null)} /> : null}
      />

      <AddProductDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        accessToken={session?.accessToken ?? null}
        onCreated={handleCreated}
      />
    </div>
  );
}

function SkeletonCard() {
  return (
    <li className="flex flex-col rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
      <div className="h-8" />
      <div className="mt-2 aspect-[5/4] rounded-xl bg-muted motion-safe:animate-pulse" />
      <div className="mt-3 h-3 w-1/3 rounded-full bg-muted motion-safe:animate-pulse" />
      <div className="mt-2 h-4 w-4/5 rounded-full bg-muted motion-safe:animate-pulse" />
      <div className="mt-2 h-5 w-16 rounded-full bg-muted motion-safe:animate-pulse" />
      <div className="mt-4 grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-10 rounded-xl bg-muted motion-safe:animate-pulse" />
        ))}
      </div>
    </li>
  );
}
