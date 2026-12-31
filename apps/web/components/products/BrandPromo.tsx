"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  findBrandPromo,
  indexBrandPromos,
  publicBrandPromosResponseSchema,
  type PublicBrandPromo,
} from "../../lib/brand-promos";
import type { ProductSettingsTranslations } from "../../locales/types";
import { cn } from "../utils";

type PromoCopy = ProductSettingsTranslations["promo"];

/** Active partner brand promo codes, indexed by normalized brand. Failure means "no promo", never an error. */
export function useBrandPromos() {
  const query = useQuery({
    queryKey: ["brand-promos"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const response = await fetch("/api/brand-promos");
      if (!response.ok) return [];
      const parsed = publicBrandPromosResponseSchema.safeParse(await response.json().catch(() => null));
      return parsed.success ? parsed.data.promos : [];
    },
  });
  const index = indexBrandPromos(query.data ?? []);
  return { findPromo: (brand: string | null | undefined) => findBrandPromo(index, brand) };
}

/** Small corner badge on a product picture. */
export function BrandPromoBadge({
  promo,
  copy,
  onClick,
  className,
}: {
  promo: PublicBrandPromo;
  copy: PromoCopy;
  onClick: () => void;
  className?: string;
}) {
  const label = [copy.badgeLabel.replace("{brand}", promo.brand), promo.discountLabel].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded-full bg-pace-semantic-warning px-1 text-[10px] font-bold leading-none text-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      %
    </button>
  );
}

/** Brand name, linked to the brand website when the brand has an active promo code. */
export function BrandName({
  brand,
  promo,
  copy,
  className,
}: {
  brand: string;
  promo: PublicBrandPromo | null;
  copy: PromoCopy;
  className?: string;
}) {
  if (!promo) return <span className={className}>{brand}</span>;
  return (
    <a
      href={promo.url}
      target="_blank"
      rel="noreferrer noopener"
      title={copy.brandLink.replace("{brand}", brand)}
      className={cn("font-semibold text-brand underline-offset-4 hover:underline", className)}
    >
      {brand}
    </a>
  );
}

/**
 * Promo proposal of a brand that has a code: dismissible after a selection, permanent (no `onClose`) in a product sheet.
 */
export function BrandPromoNotice({
  promo,
  copy,
  onClose,
}: {
  promo: PublicBrandPromo;
  copy: PromoCopy;
  onClose?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(promo.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role={onClose ? "status" : undefined}
      className="flex flex-col gap-3 rounded-xl border border-pace-semantic-warning/40 bg-pace-semantic-warningSurface p-4 sm:flex-row sm:items-center"
    >
      <span
        aria-hidden
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pace-semantic-warning text-sm font-bold text-white"
      >
        %
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-foreground">
          {copy.title.replace("{brand}", promo.brand)}
          {promo.discountLabel ? <span className="ml-2 text-pace-semantic-warning">{promo.discountLabel}</span> : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {copy.text}{" "}
          <span className="select-all rounded-md border border-dashed border-border bg-background px-2 py-0.5 font-mono font-semibold text-foreground">
            {promo.code}
          </span>
        </p>
        {promo.description ? <p className="text-xs text-muted-foreground">{promo.description}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copyCode()}
          className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground hover:border-brand hover:text-brand"
        >
          {copied ? copy.copied : copy.copy}
        </button>
        <a
          href={promo.url}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex h-10 items-center rounded-xl bg-brand px-3 text-sm font-semibold text-brand-foreground hover:bg-brand-light"
        >
          {copy.open}
        </a>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        ) : null}
      </div>
    </div>
  );
}
