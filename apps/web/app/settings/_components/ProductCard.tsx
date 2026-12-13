"use client";

import type { CSSProperties } from "react";
import { useState } from "react";

import { BrandName, BrandPromoBadge } from "../../../components/products/BrandPromo";
import { FuelTypeBadge } from "../../../components/products/FuelTypeBadge";
import { isVerifiedProduct, VerifiedProductBadge } from "../../../components/products/VerifiedProductBadge";
import { cn } from "../../../components/utils";
import type { PublicBrandPromo } from "../../../lib/brand-promos";
import type { FuelProduct } from "../../../lib/product-types";
import type { Locale, ProductSettingsTranslations } from "../../../locales/types";

type ProductCardProps = {
  product: FuelProduct;
  locale: Locale;
  selected: boolean;
  promo: PublicBrandPromo | null;
  copy: ProductSettingsTranslations;
  onToggle: (product: FuelProduct) => void;
  onPromo: (promo: PublicBrandPromo) => void;
  /** Position in the current page, used to stagger the entrance animation. */
  staggerIndex: number;
};

/**
 * Selectable catalog card. The whole card is one toggle button (stretched under the content); the few
 * links it carries (brand site, product page, promo badge) sit above it so they never nest in a button.
 */
export function ProductCard({ product, locale, selected, promo, copy, onToggle, onPromo, staggerIndex }: ProductCardProps) {
  const actionLabel = selected ? copy.actions.deselect : copy.actions.select;
  const verified = isVerifiedProduct(product);
  const style = { animationDelay: `${Math.min(staggerIndex, 11) * 40}ms` } satisfies CSSProperties;

  return (
    <li
      style={style}
      className={cn(
        "catalog-card-in group relative flex flex-col rounded-2xl border bg-card p-3 text-foreground shadow-sm sm:p-4",
        "transition-[transform,box-shadow,border-color] duration-200 ease-out motion-reduce:transition-none",
        "hover:shadow-md motion-safe:hover:-translate-y-0.5",
        "has-[[data-card-toggle]:focus-visible]:ring-2 has-[[data-card-toggle]:focus-visible]:ring-ring has-[[data-card-toggle]:focus-visible]:ring-offset-2 has-[[data-card-toggle]:focus-visible]:ring-offset-background",
        selected ? "border-brand shadow-md ring-1 ring-brand motion-safe:scale-[1.015]" : "border-border hover:border-brand-border"
      )}
    >
      {/* Stretched toggle: tapping anywhere on the card selects it for the planner. */}
      <button
        type="button"
        data-card-toggle
        aria-pressed={selected}
        aria-label={`${actionLabel} : ${product.brand ? `${product.brand} ` : ""}${product.name}`}
        title={actionLabel}
        onClick={() => onToggle(product)}
        className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none motion-safe:active:scale-[0.98] motion-safe:transition-transform"
      />

      {/* Badge row above the picture, so badges never cover it. */}
      <div className="pointer-events-none relative z-10 flex h-8 items-center gap-1.5">
        {promo ? (
          <BrandPromoBadge promo={promo} copy={copy.promo} onClick={() => onPromo(promo)} className="pointer-events-auto h-6 w-6 text-[11px]" />
        ) : null}
        {verified ? <VerifiedProductBadge locale={locale} /> : null}
        <SelectionMark selected={selected} label={copy.catalog.selected} />
      </div>

      <ProductPicture product={product} />

      <div className="pointer-events-none relative z-10 mt-3 flex flex-1 flex-col gap-1.5">
        {product.brand ? (
          <BrandName
            brand={product.brand}
            promo={promo}
            copy={copy.promo}
            className="pointer-events-auto self-start text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
          />
        ) : null}
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground sm:text-[15px]">{product.name}</p>
        <div className="flex items-center gap-2">
          <FuelTypeBadge fuelType={product.fuelType} locale={locale} />
          {product.productUrl ? (
            <a
              href={product.productUrl}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={copy.catalog.viewProduct.replace("{name}", product.name)}
              title={copy.catalog.viewProduct.replace("{name}", product.name)}
              className="pointer-events-auto -my-2 ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-brand-surface hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M14 4h6v6" />
                <path d="M20 4 10 14" />
                <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </svg>
            </a>
          ) : null}
        </div>

        <div className="mt-auto pt-2">
          <dl className="grid grid-cols-3 gap-1.5 text-center">
            <MacroChip value={product.carbsGrams} unit="g" label={copy.catalog.macroCarbs} emphasis />
            <MacroChip value={product.sodiumMg} unit="mg" label={copy.catalog.macroSodium} />
            <MacroChip value={product.caloriesKcal} unit="" label={copy.catalog.macroKcal} />
          </dl>
          <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
            {copy.catalog.protein} {product.proteinGrams} g · {copy.catalog.fat} {product.fatGrams} g
          </p>
        </div>
      </div>
    </li>
  );
}

function MacroChip({ value, unit, label, emphasis }: { value: number; unit: string; label: string; emphasis?: boolean }) {
  return (
    // Label first in the DOM (dt before dd), value shown on top.
    <div className={cn("flex min-w-0 flex-col-reverse rounded-xl px-0.5 py-1.5", emphasis ? "bg-brand-surface" : "bg-muted/60")}>
      <dt className="mt-1 truncate text-[10px] font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm font-bold tabular-nums leading-none", emphasis ? "text-brand" : "text-foreground")}>
        {value}
        {unit ? <span className="ml-0.5 text-[10px] font-semibold">{unit}</span> : null}
      </dd>
    </div>
  );
}

function SelectionMark({ selected, label }: { selected: boolean; label: string }) {
  return (
    <span
      aria-hidden="true"
      title={selected ? label : undefined}
      className={cn(
        "ml-auto inline-flex h-7 w-7 items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform] duration-200 motion-reduce:transition-none",
        selected
          ? "border-brand bg-brand text-brand-foreground motion-safe:scale-100"
          : "border-border bg-card text-transparent group-hover:border-brand-border motion-safe:scale-90"
      )}
    >
      {/* Re-keyed so the stroke draws again each time the product is selected. */}
      <svg key={selected ? "on" : "off"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
        <path d="M5 12.5 10 17.5 19 7.5" className={selected ? "catalog-check-draw" : undefined} />
      </svg>
    </span>
  );
}

/** Large product picture with a monogram fallback when the remote image is missing or fails to load. */
function ProductPicture({ product }: { product: FuelProduct }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(product.imageUrl) && failedUrl !== product.imageUrl;

  return (
    <div className="pointer-events-none relative mt-2 flex aspect-[5/4] items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-muted/40 to-muted/80">
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote product images, not optimized by Next.
        <img
          src={product.imageUrl ?? undefined}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(product.imageUrl ?? null)}
          className="h-full w-full object-contain p-4 mix-blend-multiply transition-transform duration-300 ease-out motion-safe:group-hover:scale-105 sm:p-6"
        />
      ) : (
        <span className="text-4xl font-bold uppercase text-muted-foreground/60">{product.name.slice(0, 1)}</span>
      )}
    </div>
  );
}
