"use client";

import React, { useEffect, useRef, useState, type ReactNode } from "react";

import type { FuelProduct } from "../../lib/product-types";
import { fuelTypeMeta } from "./FuelTypeBadge";

export type ProductImageSize = "sm" | "md" | "lg";

type ProductImageProduct = Pick<FuelProduct, "name" | "brand" | "imageUrl" | "fuelType">;

type ProductImageProps = {
  product: ProductImageProduct;
  /** `sm` 44 px list thumbnail, `md` 64 px picker card, `lg` full-width detail panel. */
  size?: ProductImageSize;
  className?: string;
  /** Overlays (verified badge, promo badge) positioned absolutely inside the frame. */
  children?: ReactNode;
};

const sizeStyles: Record<
  ProductImageSize,
  { frame: string; pixels: number | undefined; imagePadding: string; icon: string; initial: string }
> = {
  sm: {
    frame: "h-11 w-11 rounded-xl",
    pixels: 44,
    imagePadding: "p-1.5",
    icon: "h-5 w-5",
    initial: "bottom-0.5 right-1 text-[10px]",
  },
  md: {
    frame: "h-16 w-16 rounded-lg",
    pixels: 64,
    imagePadding: "p-1.5",
    icon: "h-7 w-7",
    initial: "bottom-1 right-1.5 text-xs",
  },
  lg: {
    frame: "h-40 w-full rounded-2xl",
    pixels: undefined,
    imagePadding: "p-3",
    icon: "h-12 w-12",
    initial: "bottom-2 right-3 text-base",
  },
};

type LoadState = "loading" | "loaded" | "error";

const brandInitial = (product: ProductImageProduct) => {
  const source = product.brand?.trim() || product.name.trim();
  return source ? source.charAt(0).toLocaleUpperCase() : "";
};

/**
 * Product visual with a guaranteed non-empty render: the image (object-contain on a neutral surface,
 * faded in once decoded) or, when the URL is missing or fails to load, a fuel-type icon on the
 * FuelTypeBadge tint with the brand initial. Remote hotlinks can disappear at any time, so every
 * product thumbnail must go through this component rather than a bare <img>.
 */
export function ProductImage({ product, size = "sm", className, children }: ProductImageProps) {
  const imageUrl = product.imageUrl?.trim() || null;
  const [state, setState] = useState<LoadState>(imageUrl ? "loading" : "error");
  const imageRef = useRef<HTMLImageElement | null>(null);
  const styles = sizeStyles[size];

  useEffect(() => {
    if (!imageUrl) {
      setState("error");
      return;
    }
    // The browser may have settled the request before hydration attached onLoad / onError.
    const image = imageRef.current;
    if (image?.complete) {
      setState(image.naturalWidth > 0 ? "loaded" : "error");
    } else {
      setState("loading");
    }
  }, [imageUrl]);

  const showFallback = !imageUrl || state === "error";
  const meta = fuelTypeMeta[product.fuelType] ?? fuelTypeMeta.other;
  const Icon = meta.Icon;
  const initial = brandInitial(product);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-border ${styles.frame} ${
        showFallback ? meta.className : "bg-background dark:bg-slate-900"
      }${className ? ` ${className}` : ""}`}
      data-product-image={showFallback ? "fallback" : state}
    >
      {showFallback ? (
        <span aria-hidden="true" className="flex h-full w-full items-center justify-center">
          <Icon className={`${styles.icon} opacity-80`} />
          {initial ? (
            <span className={`absolute font-semibold leading-none opacity-90 ${styles.initial}`}>{initial}</span>
          ) : null}
        </span>
      ) : (
        <>
          {state === "loading" ? (
            <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-muted/60" />
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element -- remote product images, not optimized by Next. */}
          <img
            ref={imageRef}
            key={imageUrl}
            src={imageUrl ?? undefined}
            alt=""
            width={styles.pixels}
            height={styles.pixels}
            loading="lazy"
            decoding="async"
            onLoad={() => setState("loaded")}
            onError={() => setState("error")}
            className={`h-full w-full object-contain ${styles.imagePadding} transition-opacity duration-300 ease-out ${
              state === "loaded" ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      )}
      {children}
    </div>
  );
}
