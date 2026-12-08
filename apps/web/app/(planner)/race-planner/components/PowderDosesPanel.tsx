"use client";

import {
  MAX_POWDER_DOSE_RATIO,
  MIN_POWDER_DOSE_RATIO,
  POWDER_DOSE_STEP_GRAMS,
  getPowderDoseRatio,
  isDosableByWeight,
  resolvePowderDoseGrams,
  setPowderDose,
  type PowderDoses,
} from "@trailplanner/shared";

import { Input } from "../../../../components/ui/input";
import { Label } from "../../../../components/ui/label";
import type { FuelProduct } from "../../../../lib/product-types";
import type { RacePlannerTranslations } from "../../../../locales/types";

type Props = {
  copy: RacePlannerTranslations["sections"]["raceInputs"]["powderDoses"];
  /** Products at their label serving (before plan doses are applied). */
  products: FuelProduct[];
  /** Products used in the plan supplies or picked as favorites, in display order. */
  relevantProductIds: string[];
  doses: PowderDoses | undefined;
  onChange: (next: PowderDoses | undefined) => void;
};

const fieldLabelClass = "text-[13px] font-medium leading-snug text-[#5C6450]";
const numberInputClass =
  "h-11 w-24 rounded-[10px] border-[#C9C5B8] font-[family-name:var(--font-plan-mono)] text-base font-semibold tabular-nums text-[#1F2410] shadow-none focus-visible:outline-[#2D5016]";

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);

/**
 * Lets the runner over- or under-dose each drink mix / electrolyte by weight (grams per flask).
 * Only products with a known label serving weight are listed; the panel renders nothing otherwise.
 */
export function PowderDosesPanel({ copy, products, relevantProductIds, doses, onChange }: Props) {
  const productsById = new Map(products.map((product) => [product.id, product]));
  const dosable = Array.from(new Set(relevantProductIds))
    .map((id) => productsById.get(id))
    .filter((product): product is FuelProduct =>
      Boolean(product && isDosableByWeight(product.fuelType, product.servingSizeGrams))
    );

  if (dosable.length === 0) return null;

  return (
    <section className="mt-4 rounded-2xl border border-[#E5E2D8] bg-white p-4" aria-labelledby="powder-doses-title">
      <h4 id="powder-doses-title" className="text-sm font-semibold text-[#1F2410]">
        {copy.title}
      </h4>
      <p className="mt-1 text-xs text-[#5C6450]">{copy.description}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {dosable.map((product) => {
          const serving = product.servingSizeGrams as number;
          const dose = resolvePowderDoseGrams(product.id, product.fuelType, serving, doses) ?? serving;
          const ratio = getPowderDoseRatio(product.id, product.fuelType, serving, doses);
          const inputId = `powder-dose-${product.id}`;
          const isCustom = dose !== Math.round(serving);
          return (
            <li key={product.id} className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Label htmlFor={inputId} className={fieldLabelClass}>
                  {fill(copy.inputLabel, { product: product.name })}
                </Label>
                <p className="text-xs text-[#5C6450]">
                  {fill(copy.labelServing, { grams: Math.round(serving) })} ·{" "}
                  {fill(copy.perUnit, {
                    carbs: Math.round(product.carbsGrams * ratio),
                    sodium: Math.round(product.sodiumMg * ratio),
                  })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id={inputId}
                  type="number"
                  inputMode="numeric"
                  step={POWDER_DOSE_STEP_GRAMS}
                  min={Math.ceil(serving * MIN_POWDER_DOSE_RATIO)}
                  max={Math.floor(serving * MAX_POWDER_DOSE_RATIO)}
                  className={numberInputClass}
                  // Uncommitted while typing ("6" on the way to "60" must not be clamped);
                  // committed and clamped on blur or Enter, then remounted with the stored value.
                  key={`${product.id}-${dose}`}
                  defaultValue={dose}
                  onBlur={(event) => {
                    const grams = Number(event.currentTarget.value);
                    if (!Number.isFinite(grams) || grams <= 0) {
                      event.currentTarget.value = String(dose);
                      return;
                    }
                    onChange(setPowderDose(doses, product.id, grams, serving));
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                />
                {isCustom ? (
                  <button
                    type="button"
                    className="min-h-11 rounded-full px-3 text-xs font-medium text-[#2D5016] underline-offset-2 hover:underline"
                    onClick={() => onChange(setPowderDose(doses, product.id, null, serving))}
                  >
                    {copy.reset}
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
