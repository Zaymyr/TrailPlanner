"use client";

import { useCallback, useState } from "react";

import type { ToolPaceInput } from "../../lib/tool-course";
import { FLAT_PACE_ERRORS, readFlatPace, type FlatPaceMode } from "../../lib/trail-time-calculator";
import { Input } from "../ui/input";

const PACE_MODES: { id: FlatPaceMode; label: string }[] = [
  { id: "pace", label: "Allure /km" },
  { id: "flat10k", label: "Temps 10 km" },
  { id: "utmb", label: "Indice UTMB" },
];

/** Real starting values, so the first « Calculer » click works without typing. The index has none: it is personal. */
const PACE_DEFAULTS: Record<FlatPaceMode, { first: string; second: string }> = {
  pace: { first: "6", second: "30" },
  flat10k: { first: "65", second: "00" },
  utmb: { first: "", second: "" },
};

const PACE_FIELDS: Record<FlatPaceMode, { legend: string; hint: string; firstLabel: string; firstDigits: number }> = {
  pace: {
    legend: "Ton allure confortable sur le plat",
    hint: "L’allure d’un footing où tu peux encore parler.",
    firstLabel: "Minutes par kilomètre",
    firstDigits: 2,
  },
  flat10k: {
    legend: "Ton temps sur 10 km plat, sans forcer",
    hint: "Un 10 km tranquille, pas ton record.",
    firstLabel: "Minutes",
    firstDigits: 3,
  },
  utmb: {
    legend: "Ton indice UTMB",
    hint: "On le convertit en allure sur le plat. C’est une approximation, l’allure reste plus précise.",
    firstLabel: "Indice UTMB",
    firstDigits: 4,
  },
};

const keepDigits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

/** Level of the runner in a public tool. `onChange` runs on every edit and must be stable (`useCallback`). */
export function useToolPace(onChange: () => void) {
  const [input, setInput] = useState<ToolPaceInput>({ mode: "pace", ...PACE_DEFAULTS.pace });
  const [error, setError] = useState<string | null>(null);

  const change = useCallback((next: ToolPaceInput) => {
    setInput(next);
    setError(null);
    onChange();
  }, [onChange]);

  return {
    input,
    error,
    /** Replaces the whole level, e.g. with the one typed in the previous tool. */
    change,
    switchMode: (mode: FlatPaceMode) => {
      if (mode !== input.mode) change({ mode, ...PACE_DEFAULTS[mode] });
    },
    /** The flat pace to calculate with, or null after showing what is missing. */
    read: (): number | null => {
      const flatPace = readFlatPace(input.mode, input.first, input.second);
      setError(flatPace === null ? FLAT_PACE_ERRORS[input.mode] : null);
      return flatPace;
    },
  };
}

export function ToolPaceFields({ pace, disabled }: { pace: ReturnType<typeof useToolPace>; disabled: boolean }) {
  const { input, error } = pace;
  const field = PACE_FIELDS[input.mode];
  const describedBy = error ? "tool-pace-error" : "tool-pace-hint";

  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Ton niveau</legend>
      <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Ce que tu connais">
        {PACE_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            aria-pressed={input.mode === mode.id}
            onClick={() => pace.switchMode(mode.id)}
            className={`min-h-11 rounded-lg px-1 text-[13px] font-semibold leading-tight sm:text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:px-3 ${
              input.mode === mode.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {mode.label}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <p id="tool-pace-legend" className="text-sm font-semibold text-foreground">{field.legend}</p>
        <div className="flex items-center gap-2" role="group" aria-labelledby="tool-pace-legend">
          <PaceInput
            label={field.firstLabel}
            value={input.first}
            placeholder={input.mode === "utmb" ? "Ex. 520" : undefined}
            invalid={Boolean(error)}
            describedBy={describedBy}
            onChange={(value) => pace.change({ ...input, first: keepDigits(value, field.firstDigits) })}
          />
          {input.mode === "utmb" ? null : (
            <>
              <span className="font-bold text-muted-foreground">{input.mode === "pace" ? ":" : "min"}</span>
              <PaceInput
                label="Secondes"
                value={input.second}
                invalid={Boolean(error)}
                describedBy={describedBy}
                onChange={(value) => pace.change({ ...input, second: keepDigits(value, 2) })}
              />
              <span className="text-sm text-muted-foreground">{input.mode === "pace" ? "min/km" : "s"}</span>
            </>
          )}
        </div>
        <p id="tool-pace-hint" className="text-sm text-muted-foreground">{field.hint}</p>
        {error ? (
          <p id="tool-pace-error" role="alert" className="text-sm font-medium text-pace-semantic-danger">
            {error}
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}

function PaceInput({
  label,
  value,
  placeholder,
  invalid,
  describedBy,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  invalid: boolean;
  describedBy: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      aria-label={label}
      inputMode="numeric"
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      onChange={(event) => onChange(event.target.value)}
      className="h-12 max-w-[6rem] text-center text-lg font-bold tabular-nums placeholder:text-base placeholder:font-normal"
    />
  );
}
