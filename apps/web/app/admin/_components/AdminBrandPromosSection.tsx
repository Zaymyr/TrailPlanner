"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { Button } from "../../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { type BrandPromo, brandPromoListResponseSchema, brandPromoSchema, isBrandPromoLive } from "../../../lib/brand-promos";

type Draft = {
  brand: string;
  promoCode: string;
  discountLabel: string;
  description: string;
  websiteUrl: string;
  isActive: boolean;
  /** yyyy-mm-dd, empty for no end date. */
  expiresOn: string;
};

const EMPTY_DRAFT: Draft = {
  brand: "",
  promoCode: "",
  discountLabel: "",
  description: "",
  websiteUrl: "https://",
  isActive: true,
  expiresOn: "",
};

const productBrandsSchema = z.object({
  products: z.array(z.object({ brand: z.string().nullable().optional(), isOfficial: z.boolean().optional() })),
});

function toDraft(promo: BrandPromo): Draft {
  return {
    brand: promo.brand,
    promoCode: promo.promoCode,
    discountLabel: promo.discountLabel ?? "",
    description: promo.description ?? "",
    websiteUrl: promo.websiteUrl,
    isActive: promo.isActive,
    expiresOn: promo.expiresAt ? promo.expiresAt.slice(0, 10) : "",
  };
}

/** End of the chosen day in Paris is close enough: the code stays visible through that whole day. */
function expiresAtFromDay(day: string) {
  return day ? new Date(`${day}T23:59:59+01:00`).toISOString() : null;
}

function formatDay(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("fr-FR");
}

export function AdminBrandPromosSection({ accessToken }: { accessToken: string | null }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const promosQuery = useQuery({
    queryKey: ["admin", "brand-promos", accessToken],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const response = await fetch("/api/admin/brand-promos", {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? "Impossible de charger les codes promo.");
      return brandPromoListResponseSchema.parse(payload).promos;
    },
  });

  const brandsQuery = useQuery({
    queryKey: ["admin", "brand-promos", "catalog-brands"],
    queryFn: async () => {
      const response = await fetch("/api/products", { cache: "no-store" });
      if (!response.ok) return [];
      const parsed = productBrandsSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) return [];
      const brands = new Set<string>();
      for (const product of parsed.data.products) {
        const brand = product.brand?.trim();
        if (brand && product.isOfficial) brands.add(brand);
      }
      return Array.from(brands).sort((left, right) => left.localeCompare(right, "fr"));
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (value: Draft) => {
      const response = await fetch("/api/admin/brand-promos", {
        method: "PUT",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: value.brand,
          promoCode: value.promoCode,
          discountLabel: value.discountLabel,
          description: value.description,
          websiteUrl: value.websiteUrl,
          isActive: value.isActive,
          expiresAt: expiresAtFromDay(value.expiresOn),
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? "Impossible d'enregistrer le code promo.");
      return brandPromoSchema.parse(payload?.promo);
    },
    onSuccess: (promo) => {
      setError(null);
      setMessage(`Code ${promo.promoCode} enregistré pour ${promo.brand}. Il apparaît sous 5 minutes côté coureurs.`);
      setDraft(null);
      void promosQuery.refetch();
    },
    onError: (caught) => {
      setMessage(null);
      setError(caught instanceof Error ? caught.message : "Impossible d'enregistrer le code promo.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (brand: string) => {
      const response = await fetch(`/api/admin/brand-promos?brand=${encodeURIComponent(brand)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? "Impossible de supprimer le code promo.");
      return brand;
    },
    onSuccess: (brand) => {
      setError(null);
      setMessage(`Code promo de ${brand} supprimé.`);
      void promosQuery.refetch();
    },
    onError: (caught) => {
      setMessage(null);
      setError(caught instanceof Error ? caught.message : "Impossible de supprimer le code promo.");
    },
  });

  const brandsWithoutCode = useMemo(() => {
    const taken = new Set((promosQuery.data ?? []).map((promo) => promo.brand.toLowerCase()));
    return (brandsQuery.data ?? []).filter((brand) => !taken.has(brand.toLowerCase()));
  }, [brandsQuery.data, promosQuery.data]);

  function update(patch: Partial<Draft>) {
    setMessage(null);
    setError(null);
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft) saveMutation.mutate(draft);
  }

  const promos = promosQuery.data ?? [];
  const isEditingExisting = Boolean(draft && promos.some((promo) => promo.brand === draft.brand));

  return (
    <section className="mt-10 space-y-5" aria-labelledby="brand-promos-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="brand-promos-title" className="text-xl font-semibold text-foreground">Codes promo des marques</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Un code par marque. Quand il est actif, les produits de la marque portent un badge % dans le catalogue (web et appli),
            le nom de la marque renvoie vers le site et la fiche produit propose le code.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setDraft({ ...EMPTY_DRAFT })} disabled={!accessToken}>
          Ajouter un code
        </Button>
      </div>

      {promosQuery.isLoading ? <p className="text-sm text-muted-foreground">Chargement des codes promo…</p> : null}
      {promosQuery.isError ? (
        <p className="text-sm text-red-600 dark:text-red-300">
          {promosQuery.error instanceof Error ? promosQuery.error.message : "Impossible de charger les codes promo."}
        </p>
      ) : null}

      {!promosQuery.isLoading && promos.length === 0 && !draft ? (
        <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          Aucun code promo pour l&apos;instant.
        </p>
      ) : null}

      {promos.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {promos.map((promo) => {
            const live = isBrandPromoLive(promo);
            const expires = formatDay(promo.expiresAt);
            return (
              <Card key={promo.brand}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{promo.brand}</p>
                      <p className="font-mono text-sm text-brand">
                        {promo.promoCode}
                        {promo.discountLabel ? <span className="ml-2 font-sans text-muted-foreground">{promo.discountLabel}</span> : null}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        live ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {live ? "Visible" : promo.isActive ? "Expiré" : "Désactivé"}
                    </span>
                  </div>
                  {promo.description ? <p className="text-xs text-muted-foreground">{promo.description}</p> : null}
                  <a className="block break-all text-xs text-brand underline-offset-4 hover:underline" href={promo.websiteUrl} target="_blank" rel="noreferrer">
                    {promo.websiteUrl}
                  </a>
                  {expires ? <p className="text-xs text-muted-foreground">Jusqu&apos;au {expires}</p> : null}
                  <div className="flex gap-2 pt-1">
                    <Button type="button" variant="outline" onClick={() => setDraft(toDraft(promo))}>
                      Modifier
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Supprimer le code promo de ${promo.brand} ?`)) deleteMutation.mutate(promo.brand);
                      }}
                    >
                      Supprimer
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {draft ? (
        <Card>
          <CardHeader>
            <CardTitle>{isEditingExisting ? `Modifier le code ${draft.brand}` : "Nouveau code promo"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="promo-brand">Marque</Label>
                <Input
                  id="promo-brand"
                  list="promo-brand-options"
                  required
                  readOnly={isEditingExisting}
                  value={draft.brand}
                  onChange={(event) => update({ brand: event.target.value })}
                  placeholder="1DEFY"
                />
                <datalist id="promo-brand-options">
                  {brandsWithoutCode.map((brand) => (
                    <option key={brand} value={brand} />
                  ))}
                </datalist>
                <p className="text-xs text-muted-foreground">Même orthographe que la marque des produits du catalogue.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="promo-code">Code</Label>
                <Input
                  id="promo-code"
                  required
                  value={draft.promoCode}
                  onChange={(event) => update({ promoCode: event.target.value.toUpperCase() })}
                  placeholder="PACEYOURSELF"
                  className="font-mono"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="promo-discount">Réduction affichée (optionnel)</Label>
                <Input
                  id="promo-discount"
                  maxLength={16}
                  value={draft.discountLabel}
                  onChange={(event) => update({ discountLabel: event.target.value })}
                  placeholder="-15 %"
                />
                <p className="text-xs text-muted-foreground">Affiché dans la fiche produit à côté du code (le badge sur la photo reste un simple %).</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="promo-expires">Fin de validité (optionnel)</Label>
                <Input
                  id="promo-expires"
                  type="date"
                  value={draft.expiresOn}
                  onChange={(event) => update({ expiresOn: event.target.value })}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="promo-url">Lien vers le site de la marque</Label>
                <Input
                  id="promo-url"
                  type="url"
                  required
                  value={draft.websiteUrl}
                  onChange={(event) => update({ websiteUrl: event.target.value })}
                  placeholder="https://1defy.fr/"
                />
                <p className="text-xs text-muted-foreground">
                  Si la boutique accepte un lien qui applique le code automatiquement, mettez-le ici.
                </p>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="promo-description">Conditions (optionnel)</Label>
                <Input
                  id="promo-description"
                  maxLength={200}
                  value={draft.description}
                  onChange={(event) => update({ description: event.target.value })}
                  placeholder="Sur tout le site, hors packs"
                />
              </div>

              <label className="flex items-start gap-3 rounded-md border border-border p-3 md:col-span-2">
                <input
                  className="mt-1 h-4 w-4 accent-brand"
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(event) => update({ isActive: event.target.checked })}
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">Afficher aux coureurs</span>
                  <span className="block text-xs text-muted-foreground">Décochez pour garder le code sans le montrer.</span>
                </span>
              </label>

              <div className="flex gap-2 md:col-span-2">
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Enregistrement…" : "Enregistrer"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {message ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
      {error ? <p className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}
    </section>
  );
}
