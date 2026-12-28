"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import type { RacePeriodFilter } from "../../../lib/race-discovery";
import type { CatalogOption, CatalogOptions } from "../catalog-choices";

const PERIOD_LABELS: Record<RacePeriodFilter, string> = { upcoming: "À venir", past: "Passées", all: "Toutes" };

/**
 * A form field that opens a panel, drawn like the native selects next to it. Native <details>:
 * its inputs belong to the form even when closed. On a phone the panel takes the form's full width.
 */
function ChoiceMenu({
  label,
  summary,
  isSet,
  onClear,
  fieldClassName,
  children,
}: {
  label: string;
  summary: string;
  isSet: boolean;
  onClear: () => void;
  fieldClassName: string;
  children: ReactNode;
}) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeFromOutside = (event: Event) => {
      const menu = menuRef.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("focusin", closeFromOutside);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("focusin", closeFromOutside);
    };
  }, []);

  return (
    <div className="min-w-0 text-xs font-medium text-muted-foreground lg:relative">
      <span aria-hidden="true" className="block">{label}</span>
      <details
        ref={menuRef}
        className="group/menu"
        // On a phone the panel often opens below the fold, with its submit button.
        onToggle={() => {
          if (menuRef.current?.open) panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !menuRef.current?.open) return;
          menuRef.current.open = false;
          menuRef.current.querySelector("summary")?.focus();
        }}
      >
        <summary className={`${fieldClassName} flex cursor-pointer list-none items-center gap-2 focus-visible:border-brand-border focus-visible:ring-2 [&::-webkit-details-marker]:hidden ${isSet ? "border-brand-border font-semibold" : ""}`}>
          <span className="sr-only">{label} : </span>
          <span className="min-w-0 flex-1 truncate">{summary}</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open/menu:rotate-180">
            <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div ref={panelRef} className="absolute inset-x-3 z-30 mt-1 scroll-my-3 overflow-hidden rounded-xl border border-border bg-card text-sm text-foreground shadow-lg lg:right-auto lg:left-0 lg:w-80">
          <div className="max-h-[min(22rem,55vh)] space-y-4 overflow-y-auto overscroll-contain p-3">{children}</div>
          <div className="flex gap-2 border-t border-border p-2">
            <button type="button" onClick={onClear} disabled={!isSet} className="min-h-11 flex-1 rounded-xl px-3 font-semibold text-muted-foreground transition hover:text-foreground disabled:opacity-45">
              Effacer
            </button>
            <button type="submit" className="min-h-11 flex-1 rounded-xl bg-brand px-3 font-semibold text-brand-foreground transition hover:bg-brand-light">
              Voir les courses
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}

function OptionChecklist({
  name,
  legend,
  isLegendVisible = false,
  options,
  checked,
  onChange,
}: {
  name: string;
  legend: string;
  isLegendVisible?: boolean;
  options: CatalogOption[];
  checked: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className={isLegendVisible ? "pb-1 text-xs font-medium text-muted-foreground" : "sr-only"}>{legend}</legend>
      {options.map(({ value, label, count }) => (
        <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 hover:bg-brand-surface lg:min-h-9">
          <input
            type="checkbox"
            name={name}
            value={value}
            checked={checked.includes(value)}
            onChange={(event) => onChange(event.target.checked ? [...checked, value] : checked.filter((other) => other !== value))}
            className="h-5 w-5 shrink-0 accent-brand"
          />
          <span className="min-w-0 flex-1">{label}</span>
          <span className="text-xs text-muted-foreground">{count}<span className="sr-only"> événement{count === 1 ? "" : "s"}</span></span>
        </label>
      ))}
    </fieldset>
  );
}

const getOptionLabel = (options: CatalogOption[], value: string) => options.find((option) => option.value === value)?.label ?? value;

export function CatalogRegionField({ options, regions: initialRegions, fieldClassName }: { options: CatalogOption[]; regions: string[]; fieldClassName: string }) {
  const [regions, setRegions] = useState(initialRegions);
  const summary = regions.length > 1 ? `${regions.length} régions` : regions.length ? getOptionLabel(options, regions[0]) : "Toutes";

  return (
    <ChoiceMenu label="Région" summary={summary} isSet={regions.length > 0} onClear={() => setRegions([])} fieldClassName={fieldClassName}>
      <OptionChecklist name="region" legend="Régions" options={options} checked={regions} onChange={setRegions} />
    </ChoiceMenu>
  );
}

type DateChoice = { weekend: string; months: string[]; period: RacePeriodFilter };
const ANY_UPCOMING: DateChoice = { weekend: "", months: [], period: "upcoming" };

/** One weekend, some months or a period: each choice replaces the others, as it does in the URL. */
export function CatalogDateField({
  options,
  fieldClassName,
  ...initialChoice
}: DateChoice & { options: Pick<CatalogOptions, "months" | "weekends">; fieldClassName: string }) {
  const [{ weekend, months, period }, setChoice] = useState<DateChoice>(initialChoice);
  const id = useId();

  const summary = weekend
    ? getOptionLabel(options.weekends.flatMap((group) => group.options), weekend)
    : months.length > 1
      ? `${months.length} mois`
      : months.length
        ? getOptionLabel(options.months, months[0])
        : PERIOD_LABELS[period];

  return (
    <ChoiceMenu
      label="Dates"
      summary={summary}
      isSet={Boolean(weekend) || months.length > 0 || period !== "upcoming"}
      onClear={() => setChoice(ANY_UPCOMING)}
      fieldClassName={fieldClassName}
    >
      <div className="space-y-1">
        <label htmlFor={`${id}-weekend`} className="text-xs font-medium text-muted-foreground">Un week-end précis, du vendredi au dimanche</label>
        <select
          id={`${id}-weekend`}
          name="weekend"
          value={weekend}
          onChange={(event) => setChoice({ ...ANY_UPCOMING, weekend: event.target.value })}
          className={fieldClassName}
        >
          <option value="">Choisir un week-end</option>
          {options.weekends.map((group) => (
            <optgroup key={group.month} label={group.month}>
              {group.options.map(({ value, label, count }) => (
                <option key={value} value={value}>{label} ({count} événement{count === 1 ? "" : "s"})</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <OptionChecklist
        name="mois"
        legend="Ou un ou plusieurs mois"
        isLegendVisible
        options={options.months}
        checked={months}
        onChange={(values) => setChoice({ ...ANY_UPCOMING, months: values })}
      />
      <div className="space-y-1">
        <label htmlFor={`${id}-period`} className="text-xs font-medium text-muted-foreground">Ou une période</label>
        <select
          id={`${id}-period`}
          name="period"
          value={period}
          onChange={(event) => setChoice({ ...ANY_UPCOMING, period: event.target.value as RacePeriodFilter })}
          className={fieldClassName}
        >
          {(Object.keys(PERIOD_LABELS) as RacePeriodFilter[]).map((value) => <option key={value} value={value}>{PERIOD_LABELS[value]}</option>)}
        </select>
      </div>
    </ChoiceMenu>
  );
}
