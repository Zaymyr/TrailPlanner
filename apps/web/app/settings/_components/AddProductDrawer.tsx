"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Drawer } from "../../../components/ui/Drawer";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { getFuelTypeLabel } from "../../../components/products/FuelTypeBadge";
import { defaultFuelType, fuelTypeSchema, fuelTypeValues } from "../../../lib/fuel-types";
import { upsertLocalProduct } from "../../../lib/local-products";
import { fuelProductSchema, type FuelProduct } from "../../../lib/product-types";
import { useI18n } from "../../i18n-provider";
import { FieldError } from "./FieldError";

const productDetailSchema = z.object({ product: fuelProductSchema });
/** 16 px text on phones (no iOS zoom), 44 px touch height. */
const fieldClassName = "h-11 rounded-xl text-base sm:text-sm";

const createLocalProductId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

type AddProductDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accessToken: string | null;
  /** Called with the created product (shared catalog or local), to refresh the list and select it. */
  onCreated: (product: FuelProduct) => void;
};

/** « Ajouter un nouveau produit » side sheet: same form, validation, zero-value warning and sign-in gating as before. */
export function AddProductDrawer({ open, onOpenChange, accessToken, onCreated }: AddProductDrawerProps) {
  const { t, locale } = useI18n();
  const authMissing = !accessToken;
  const [warningDraft, setWarningDraft] = useState<{ values: ProductFormValues; zeroFields: string[] } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  const productFormSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t.racePlanner.validation.required),
        fuelType: fuelTypeSchema,
        carbsGrams: z.coerce.number().nonnegative({ message: t.productSettings.validation.nonNegative }),
        sodiumMg: z.coerce.number().nonnegative({ message: t.racePlanner.validation.nonNegative }),
        caloriesKcal: z.coerce.number().nonnegative({ message: t.racePlanner.validation.nonNegative }),
        proteinGrams: z.coerce.number().nonnegative({ message: t.racePlanner.validation.nonNegative }),
        fatGrams: z.coerce.number().nonnegative({ message: t.racePlanner.validation.nonNegative }),
        productUrl: z
          .string()
          .trim()
          .optional()
          .transform((value) => (value ? value : undefined))
          .pipe(z.string().url({ message: t.productSettings.validation.invalidUrl }).optional()),
      }),
    [
      t.productSettings.validation.invalidUrl,
      t.productSettings.validation.nonNegative,
      t.racePlanner.validation.nonNegative,
      t.racePlanner.validation.required,
    ]
  );

  type ProductFormValues = z.infer<typeof productFormSchema>;

  const fuelTypeOptions = useMemo(
    () => fuelTypeValues.map((value) => ({ value, label: getFuelTypeLabel(value, locale) })),
    [locale]
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: "",
      fuelType: defaultFuelType,
      carbsGrams: 25,
      sodiumMg: 85,
      caloriesKcal: 100,
      proteinGrams: 0,
      fatGrams: 0,
      productUrl: "",
    },
  });

  const createProductMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      if (!accessToken) {
        const slugBase = values.name
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)+/g, "");
        const suffix = Math.random().toString(36).slice(2, 6);
        const product: FuelProduct = {
          id: createLocalProductId(),
          slug: slugBase ? `${slugBase}-${suffix}` : `product-${suffix}`,
          name: values.name,
          fuelType: values.fuelType,
          productUrl: values.productUrl ?? undefined,
          caloriesKcal: values.caloriesKcal,
          carbsGrams: values.carbsGrams,
          sodiumMg: values.sodiumMg,
          proteinGrams: values.proteinGrams,
          fatGrams: values.fatGrams,
          waterMl: 0,
        };

        upsertLocalProduct(product);
        return product;
      }

      const response = await fetch("/api/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(values),
      });

      const data = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        const message = (data as { message?: string } | null)?.message ?? t.productSettings.errors.createFailed;
        throw new Error(message);
      }

      const parsed = productDetailSchema.safeParse(data);

      if (!parsed.success) {
        throw new Error(t.productSettings.errors.createFailed);
      }

      return parsed.data.product;
    },
    onSuccess: (product) => {
      setFormError(null);
      setFormMessage(t.productSettings.success);
      reset();
      onCreated(product);
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : t.productSettings.errors.createFailed;
      setFormError(message);
      setFormMessage(null);
    },
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    setFormMessage(null);
    const zeroFields: string[] = [];
    if (values.carbsGrams === 0) zeroFields.push(t.productSettings.fields.carbs);
    if (values.caloriesKcal === 0) zeroFields.push(t.productSettings.fields.calories);
    if (values.proteinGrams === 0) zeroFields.push(t.productSettings.fields.protein);
    if (values.fatGrams === 0) zeroFields.push(t.productSettings.fields.fat);
    if (values.sodiumMg === 0) zeroFields.push(t.productSettings.fields.sodium);

    if (zeroFields.length > 0) {
      setWarningDraft({ values, zeroFields });
      return;
    }

    return createProductMutation.mutate(values);
  });

  const handleOpenChange = (next: boolean) => {
    if (!next) setWarningDraft(null);
    onOpenChange(next);
  };

  const numberField = (id: "carbsGrams" | "sodiumMg" | "caloriesKcal" | "proteinGrams" | "fatGrams", label: string, step: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="number" inputMode="decimal" step={step} min="0" className={fieldClassName} {...register(id)} disabled={authMissing} />
      {errors[id] && <FieldError>{errors[id]?.message}</FieldError>}
    </div>
  );

  return (
    <Drawer
      open={open}
      onOpenChange={handleOpenChange}
      title={t.productSettings.formTitle}
      description={t.productSettings.formDescription}
      widthClassName="w-full sm:max-w-md"
      className="catalog-sheet-in bg-card text-foreground sm:rounded-l-3xl"
    >
      <div className="space-y-4 px-5 pb-8 pt-1">
        {authMissing && (
          <p className="rounded-xl border border-pace-semantic-warning/40 bg-pace-semantic-warningSurface px-4 py-3 text-sm text-foreground">
            {t.productSettings.formSignInHint}{" "}
            <Link href="/sign-in" className="font-semibold text-brand underline-offset-4 hover:underline">
              {t.productSettings.signInCta}
            </Link>
          </p>
        )}
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t.productSettings.fields.name}</Label>
            <Input id="name" placeholder={t.productSettings.namePlaceholder} className={fieldClassName} {...register("name")} disabled={authMissing} />
            {errors.name && <FieldError>{errors.name.message}</FieldError>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fuelType">{t.productSettings.fields.fuelType}</Label>
            <select
              id="fuelType"
              className={`w-full border border-border bg-card px-3 text-foreground shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${fieldClassName}`}
              {...register("fuelType")}
              disabled={authMissing}
            >
              {fuelTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.fuelType && <FieldError>{errors.fuelType.message}</FieldError>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {numberField("carbsGrams", t.productSettings.fields.carbs, "1")}
            {numberField("sodiumMg", t.productSettings.fields.sodium, "1")}
            {numberField("caloriesKcal", t.productSettings.fields.calories, "1")}
            {numberField("proteinGrams", t.productSettings.fields.protein, "0.1")}
            {numberField("fatGrams", t.productSettings.fields.fat, "0.1")}
          </div>

          <div className="space-y-2">
            <Label htmlFor="productUrl">{t.productSettings.fields.productUrl}</Label>
            <Input
              id="productUrl"
              placeholder={t.productSettings.urlPlaceholder}
              className={fieldClassName}
              {...register("productUrl")}
              disabled={authMissing}
              inputMode="url"
            />
            {errors.productUrl && <FieldError>{errors.productUrl.message}</FieldError>}
          </div>

          {formError && <FieldError>{formError}</FieldError>}
          {formMessage && (
            <p role="status" className="text-sm font-medium text-brand">
              {formMessage}
            </p>
          )}

          <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold" disabled={authMissing || createProductMutation.isPending}>
            {createProductMutation.isPending ? t.productSettings.submitting : t.productSettings.submit}
          </Button>
        </form>
      </div>

      {warningDraft && (
        // Inside the sheet so the focus trap keeps it reachable; covers the panel only.
        <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="zero-values-title"
            className="journey-step-in w-full max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 text-foreground shadow-2xl"
          >
            <h2 id="zero-values-title" className="text-lg font-bold text-foreground">
              {t.productSettings.warning.title}
            </h2>
            <p className="text-sm text-muted-foreground">{t.productSettings.warning.description}</p>
            <ul className="list-disc space-y-1 pl-5 text-sm font-medium text-foreground">
              {warningDraft.zeroFields.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" className="h-11 rounded-xl" onClick={() => setWarningDraft(null)}>
                {t.productSettings.warning.back}
              </Button>
              <Button
                className="h-11 rounded-xl"
                onClick={() => {
                  if (warningDraft) {
                    createProductMutation.mutate(warningDraft.values);
                    setWarningDraft(null);
                  }
                }}
                disabled={createProductMutation.isPending}
              >
                {t.productSettings.warning.confirm}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
