"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { fuelTypeMeta, getFuelTypeLabel } from "../../../components/products/FuelTypeBadge";
import { cn } from "../../../components/utils";
import { fuelTypeValues, type FuelType } from "../../../lib/fuel-types";
import type { Locale, ProductSettingsTranslations } from "../../../locales/types";
import {
  catalogSortOptions,
  defaultCatalogFilters,
  hasActiveFilters,
  type BrandOption,
  type CatalogFilterState,
  type CatalogSort,
} from "./catalog-filters";

type CatalogFiltersProps = {
  filters: CatalogFilterState;
  onChange: (next: CatalogFilterState) => void;
  fuelTypeCounts: Map<FuelType, number>;
  brandOptions: BrandOption[];
  resultCount: number;
  locale: Locale;
  copy: ProductSettingsTranslations;
  onRefresh: () => void;
  refreshing: boolean;
};

/** 16 px text on phones (no iOS zoom), 44 px touch height. */
const fieldClass =
  "h-11 rounded-xl border border-border bg-card text-base text-foreground shadow-sm transition placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";
const pillClass =
  "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40";
const pillIdle = "border-border bg-card text-foreground hover:border-brand-border hover:text-brand";
const pillActive = "border-brand bg-brand text-brand-foreground shadow-sm";

const toggleValue = <T,>(values: T[], value: T) => (values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

/** Sticky catalog filter bar: search, type chips with counts, brands, sort, « Mes favoris », active chips. */
export function CatalogFilters({
  filters,
  onChange,
  fuelTypeCounts,
  brandOptions,
  resultCount,
  locale,
  copy,
  onRefresh,
  refreshing,
}: CatalogFiltersProps) {
  const catalog = copy.catalog;
  const searchId = useId();
  const sortId = useId();
  const update = (patch: Partial<CatalogFilterState>) => onChange({ ...filters, ...patch });

  const brandLabels = useMemo(() => new Map(brandOptions.map((option) => [option.key, option.label])), [brandOptions]);
  const activeChips = [
    ...(filters.query.trim()
      ? [{ key: "query", label: catalog.searchChip.replace("{query}", filters.query.trim()), remove: () => update({ query: "" }) }]
      : []),
    ...filters.fuelTypes.map((fuelType) => ({
      key: `type-${fuelType}`,
      label: getFuelTypeLabel(fuelType, locale),
      remove: () => update({ fuelTypes: filters.fuelTypes.filter((value) => value !== fuelType) }),
    })),
    ...filters.brands.map((brand) => ({
      key: `brand-${brand}`,
      label: brandLabels.get(brand) ?? brand,
      remove: () => update({ brands: filters.brands.filter((value) => value !== brand) }),
    })),
    ...(filters.favoritesOnly ? [{ key: "favorites", label: catalog.favorites, remove: () => update({ favoritesOnly: false }) }] : []),
  ];

  return (
    <section
      aria-label={catalog.filtersLabel}
      className="sticky top-0 z-30 -mx-4 flex flex-col gap-2 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur-md sm:gap-3 sm:py-3 supports-[backdrop-filter]:bg-background/75 sm:mx-0 sm:rounded-2xl sm:border sm:px-4 sm:shadow-sm"
    >
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <label htmlFor={searchId} className="sr-only">
            {catalog.searchLabel}
          </label>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id={searchId}
            type="search"
            value={filters.query}
            onChange={(event) => update({ query: event.target.value })}
            placeholder={catalog.searchPlaceholder}
            autoComplete="off"
            className={cn(fieldClass, "w-full pl-10 pr-3")}
          />
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={copy.actions.refresh}
          title={copy.actions.refresh}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground shadow-sm transition hover:border-brand-border hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("h-4 w-4", refreshing && "motion-safe:animate-spin")}>
            <path d="M21 12a9 9 0 1 1-2.6-6.4" />
            <path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>

      <div role="group" aria-label={catalog.typeGroupLabel} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {fuelTypeValues.map((fuelType) => {
          const active = filters.fuelTypes.includes(fuelType);
          const count = fuelTypeCounts.get(fuelType) ?? 0;
          const Icon = fuelTypeMeta[fuelType].Icon;
          return (
            <button
              key={fuelType}
              type="button"
              aria-pressed={active}
              disabled={!active && count === 0}
              onClick={() => update({ fuelTypes: toggleValue(filters.fuelTypes, fuelType) })}
              className={cn(pillClass, active ? pillActive : pillIdle)}
            >
              <Icon className="h-4 w-4" />
              {getFuelTypeLabel(fuelType, locale)}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-white/20" : "bg-muted text-muted-foreground")}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 sm:flex-wrap">
        <BrandFilter options={brandOptions} selected={filters.brands} onChange={(brands) => update({ brands })} copy={copy} />
        <button
          type="button"
          aria-pressed={filters.favoritesOnly}
          aria-label={catalog.favorites}
          title={catalog.favorites}
          onClick={() => update({ favoritesOnly: !filters.favoritesOnly })}
          className={cn(pillClass, "max-sm:w-11 max-sm:justify-center max-sm:px-0", filters.favoritesOnly ? pillActive : pillIdle)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill={filters.favoritesOnly ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="h-4 w-4">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <span className="hidden sm:inline">{catalog.favorites}</span>
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          <label htmlFor={sortId} className="hidden text-sm font-medium text-muted-foreground sm:inline">
            {catalog.sortLabel}
          </label>
          <select
            id={sortId}
            value={filters.sort}
            aria-label={catalog.sortLabel}
            onChange={(event) => update({ sort: event.target.value as CatalogSort })}
            className={cn(fieldClass, "w-full min-w-0 cursor-pointer pl-3 pr-8 font-medium sm:w-auto sm:max-w-[13rem]")}
          >
            {catalogSortOptions.map((option) => (
              <option key={option} value={option}>
                {catalog.sort[option]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex min-h-6 flex-wrap items-center gap-2 text-sm">
        <p aria-live="polite" className="font-semibold tabular-nums text-foreground">
          {(resultCount === 1 ? catalog.resultCountOne : catalog.resultCountOther).replace("{count}", String(resultCount))}
        </p>
        {activeChips.length > 0 ? <span aria-hidden="true" className="h-4 w-px bg-border" /> : null}
        {activeChips.map((chip) => (
          <span key={chip.key} className="inline-flex items-center gap-1 rounded-full bg-brand-surface py-1 pl-3 pr-1 text-xs font-semibold text-brand">
            {chip.label}
            <button
              type="button"
              onClick={chip.remove}
              aria-label={catalog.removeFilter.replace("{label}", chip.label)}
              className="relative inline-flex h-6 w-6 items-center justify-center rounded-full transition hover:bg-brand/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring after:absolute after:-inset-2.5 after:content-['']"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="h-3 w-3">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </span>
        ))}
        {hasActiveFilters(filters) ? (
          <button
            type="button"
            onClick={() => onChange({ ...defaultCatalogFilters, sort: filters.sort })}
            className="inline-flex h-11 items-center rounded-full px-3 text-sm font-semibold text-muted-foreground underline-offset-4 transition hover:text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {catalog.clearAll}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function BrandFilter({
  options,
  selected,
  onChange,
  copy,
}: {
  options: BrandOption[];
  selected: string[];
  onChange: (brands: string[]) => void;
  copy: ProductSettingsTranslations;
}) {
  const catalog = copy.catalog;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visibleOptions = normalizedQuery ? options.filter((option) => option.label.toLowerCase().includes(normalizedQuery)) : options;
  const active = selected.length > 0;

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
        className={cn(pillClass, active ? pillActive : pillIdle)}
      >
        {active ? catalog.brandsCount.replace("{count}", String(selected.length)) : catalog.brands}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", open && "rotate-180")}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label={catalog.brands}
          className="journey-step-in absolute left-0 top-full z-40 mt-2 flex w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
        >
          <div className="border-b border-border p-2">
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={catalog.brandSearchPlaceholder}
              aria-label={catalog.brandSearchPlaceholder}
              autoComplete="off"
              className={cn(fieldClass, "w-full px-3 shadow-none")}
            />
          </div>
          <ul className="max-h-72 overflow-y-auto overscroll-contain p-1">
            {visibleOptions.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-muted-foreground">{catalog.brandEmpty}</li>
            ) : (
              visibleOptions.map((option) => {
                const checked = selected.includes(option.key);
                return (
                  <li key={option.key}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm text-foreground transition-colors hover:bg-muted/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onChange(toggleValue(selected, option.key))}
                        className="h-4 w-4 shrink-0 rounded border-border accent-[hsl(var(--brand))] focus:outline-none"
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{option.label}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">{option.count}</span>
                    </label>
                  </li>
                );
              })
            )}
          </ul>
          {active ? (
            <div className="border-t border-border p-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-muted-foreground transition hover:bg-muted/60 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {catalog.brandClear}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
