"use client";

import { useEffect, useMemo, useState } from "react";

import {
  CARB_BRAND_FUEL_TYPES,
  CARB_BRAND_PARAM,
  CARB_BRAND_PRODUCTS_API_PATH,
  CARB_BRAND_PRODUCTS_PARAM,
  carbBrandProductsResponseSchema,
  type CarbBrandFuelType,
  type CarbBrandProduct,
} from "../../../lib/carb-calculator-brand";
import { CARB_CALCULATOR_EMBED_FRAME_PATH, buildCarbCalculatorEmbedSnippet } from "../../../lib/carb-calculator-embed";
import { EmbedSnippet } from "./EmbedSnippet";

const TYPE_LABELS: Record<CarbBrandFuelType, string> = { gel: "Gel", drink_mix: "Boisson", bar: "Barre" };
const selectClass =
  "min-h-11 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const fetchCatalog = async (brand: string | null, signal: AbortSignal) => {
  const query = brand ? `?${CARB_BRAND_PARAM}=${encodeURIComponent(brand)}` : "";
  const response = await fetch(`${CARB_BRAND_PRODUCTS_API_PATH}${query}`, { signal });
  if (!response.ok) return null;
  const parsed = carbBrandProductsResponseSchema.safeParse(await response.json());
  return parsed.success ? parsed.data : null;
};

/** Builds the widget code: generic, or with one catalog brand and its chosen products. */
export function EmbedConfigurator({ siteUrl }: { siteUrl: string }) {
  const [brands, setBrands] = useState<string[]>([]);
  const [brand, setBrand] = useState("");
  const [products, setProducts] = useState<CarbBrandProduct[]>([]);
  const [chosen, setChosen] = useState<Partial<Record<CarbBrandFuelType, string>>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(null, controller.signal)
      .then((catalog) => setBrands(catalog?.brands ?? []))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setProducts([]);
    setChosen({});
    if (!brand) return;
    const controller = new AbortController();
    fetchCatalog(brand, controller.signal)
      .then((catalog) => setProducts(catalog?.products ?? []))
      .catch(() => undefined);
    return () => controller.abort();
  }, [brand]);

  const productSlugs = useMemo(
    () => CARB_BRAND_FUEL_TYPES.flatMap((type) => (chosen[type] ? [chosen[type] as string] : [])),
    [chosen],
  );
  const snippet = buildCarbCalculatorEmbedSnippet(siteUrl, { brand, productSlugs });
  const previewParams = new URLSearchParams();
  if (brand) previewParams.set(CARB_BRAND_PARAM, brand);
  if (brand && productSlugs.length > 0) previewParams.set(CARB_BRAND_PRODUCTS_PARAM, productSlugs.join(","));
  const previewQuery = previewParams.toString();

  return (
    <div className="space-y-8">
      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">Le code à coller</h2>
          <EmbedSnippet snippet={snippet} />
        </div>
        <div className="space-y-4 rounded-2xl border border-brand-border bg-brand-surface/50 p-6">
          <h2 className="text-xl font-semibold text-foreground">Option marque de nutrition</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Vous vendez des produits présents dans notre catalogue ? Le calculateur traduit le résultat avec vos gels,
            barres et boissons, avec un lien pour les acheter.
          </p>
          <label className="block space-y-1.5 text-sm font-semibold text-foreground">
            Marque
            <select className={selectClass} value={brand} onChange={(event) => setBrand(event.target.value)}>
              <option value="">Sans marque (équivalents génériques)</option>
              {brands.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {CARB_BRAND_FUEL_TYPES.map((type) => {
            const options = products.filter((product) => product.fuelType === type);
            if (options.length === 0) return null;
            return (
              <label key={type} className="block space-y-1.5 text-sm font-semibold text-foreground">
                {TYPE_LABELS[type]}
                <select
                  className={selectClass}
                  value={chosen[type] ?? ""}
                  onChange={(event) => setChosen((current) => ({ ...current, [type]: event.target.value }))}
                >
                  <option value="">Choix automatique</option>
                  {options.map((product) => (
                    <option key={product.slug} value={product.slug}>
                      {product.name} ({product.carbsGrams} g)
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Aperçu</h2>
        <iframe
          key={previewQuery}
          src={`${CARB_CALCULATOR_EMBED_FRAME_PATH}${previewQuery ? `?${previewQuery}` : ""}`}
          title="Aperçu du calculateur de glucides intégrable"
          loading="lazy"
          className="h-[1250px] w-full rounded-2xl border border-border md:h-[820px]"
        />
      </section>
    </div>
  );
}
