"use client";

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { RacePicker } from "../../components/tools/RacePicker";
import { RunnerIcon } from "../../components/tools/RunnerIcon";
import { ToolPresetGrid } from "../../components/tools/ToolPresetGrid";
import { ToolResultWaiting } from "../../components/tools/ToolResultWaiting";
import { CARB_CALCULATOR_PATH } from "../../lib/carb-calculator-embed";
import { trackToolCalculated, trackToolCtaClicked } from "../../lib/product-analytics";
import type { EstimableRace } from "../../lib/race-estimate-search";
import { rememberFunnelSourceRace } from "../../lib/race-funnel-source";
import {
  FLAT_PACE_ERRORS,
  TRAIL_DISTANCE_MAX_KM,
  TRAIL_DISTANCE_MIN_KM,
  TRAIL_GAIN_MAX_M,
  TRAIL_TIME_PRESETS,
  getKmEffort,
  getTrailTimeRange,
  parseTrailDistanceKm,
  parseTrailGainM,
  readFlatPace,
  type FlatPaceMode,
  type TrailTimePresetId,
} from "../../lib/trail-time-calculator";
import {
  estimateCourseTime,
  formatDurationHm,
  formatPaceMinPerKm,
  type QuickEstimateResult,
} from "../(planner)/race-planner/utils/quick-estimate";
import { storeQuickEstimateInputs } from "../(planner)/race-planner/utils/quick-estimate-storage";

const CALCULATION_DELAY_MS = 800;

const DEFAULT_PRESET = TRAIL_TIME_PRESETS[1];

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

type Course = { distanceKm: number; elevationGainM: number; race: EstimableRace | null };
type Result = { course: Course; estimate: QuickEstimateResult };
type FieldErrors = { distance?: string; gain?: string; pace?: string };

const keepDigits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);
const formatKm = (km: number) => km.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/**
 * A catalogue race is computed by the server, which knows its profile and its aid
 * stations. Without an answer the published distance and D+ give the total time.
 */
async function estimateCourse(course: Course, flatPaceMinPerKm: number): Promise<QuickEstimateResult | null> {
  if (course.race) {
    try {
      const response = await fetch("/api/race-estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogRaceId: course.race.id, flatPaceMinPerKm }),
      });
      if (response.ok) {
        const data = (await response.json()) as { fromPace: QuickEstimateResult | null };
        if (data.fromPace) return data.fromPace;
      }
    } catch {
      // Fall through to the local estimate.
    }
  }
  return estimateCourseTime(
    { distanceKm: course.distanceKm, elevationGainM: course.elevationGainM, elevationLossM: null },
    flatPaceMinPerKm,
  );
}

export function TrailTimeCalculator() {
  const [presetId, setPresetId] = useState<TrailTimePresetId | null>(DEFAULT_PRESET.id);
  const [distance, setDistance] = useState(String(DEFAULT_PRESET.distanceKm));
  const [gain, setGain] = useState(String(DEFAULT_PRESET.elevationGainM));
  const [race, setRace] = useState<EstimableRace | null>(null);
  const [paceMode, setPaceMode] = useState<FlatPaceMode>("pace");
  const [paceFirst, setPaceFirst] = useState(PACE_DEFAULTS.pace.first);
  const [paceSecond, setPaceSecond] = useState(PACE_DEFAULTS.pace.second);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isCalculating, setIsCalculating] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const calculationIdRef = useRef(0);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  // A calculation still running when the page is left must not write its result.
  useEffect(() => () => void (calculationIdRef.current += 1), []);

  // Any change hides the result until the runner asks for a new calculation.
  const resetResult = () => {
    setResult(null);
    setErrors({});
  };

  const applyCourse = (next: { distanceKm: number; elevationGainM: number }) => {
    setDistance(String(next.distanceKm).replace(".", ","));
    setGain(String(Math.round(next.elevationGainM)));
    resetResult();
  };

  const editCourse = () => {
    setPresetId(null);
    setRace(null);
    resetResult();
  };

  const switchPaceMode = (next: FlatPaceMode) => {
    if (next === paceMode) return;
    setPaceMode(next);
    setPaceFirst(PACE_DEFAULTS[next].first);
    setPaceSecond(PACE_DEFAULTS[next].second);
    resetResult();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCalculating) return;
    // The published figures of a chosen race, not their rounded text.
    const distanceKm = race?.distanceKm ?? parseTrailDistanceKm(distance);
    const elevationGainM = race?.elevationGainM ?? parseTrailGainM(gain);
    const flatPace = readFlatPace(paceMode, paceFirst, paceSecond);
    if (distanceKm === null || elevationGainM === null || flatPace === null) {
      setResult(null);
      setErrors({
        distance:
          distanceKm === null ? `Indique une distance entre ${TRAIL_DISTANCE_MIN_KM} et ${TRAIL_DISTANCE_MAX_KM} km.` : undefined,
        gain:
          elevationGainM === null
            ? `Indique un dénivelé positif entre 0 et ${TRAIL_GAIN_MAX_M.toLocaleString("fr-FR")} m.`
            : undefined,
        pace: flatPace === null ? FLAT_PACE_ERRORS[paceMode] : undefined,
      });
      return;
    }

    const course: Course = { distanceKm, elevationGainM, race };
    const calculationId = (calculationIdRef.current += 1);
    setErrors({});
    setResult(null);
    setIsCalculating(true);
    const [estimate] = await Promise.all([
      estimateCourse(course, flatPace),
      new Promise((resolve) => setTimeout(resolve, CALCULATION_DELAY_MS)),
    ]);
    if (calculationId !== calculationIdRef.current) return;
    setIsCalculating(false);
    if (!estimate) {
      setErrors({ distance: "Impossible de calculer ce temps. Vérifie la distance et le dénivelé." });
      return;
    }
    setResult({ course, estimate });
    storeQuickEstimateInputs({ flatPaceMinPerKm: flatPace, utmbIndex: paceMode === "utmb" ? Number(paceFirst) : null });
    rememberFunnelSourceRace(race?.id);
    trackToolCalculated({ tool: "trail_time", input: paceMode, sourceRace: race?.id });
  };

  const paceField = PACE_FIELDS[paceMode];

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_1fr]">
      <Card className="flex min-w-0 flex-col">
        <CardContent className="flex flex-1 flex-col pb-7 pt-7 max-sm:px-4">
          <form className="flex flex-1 flex-col justify-between gap-6" onSubmit={handleSubmit} noValidate>
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Ta course</p>
                <ToolPresetGrid
                  presets={TRAIL_TIME_PRESETS}
                  activeId={presetId}
                  disabled={isCalculating}
                  onSelect={(preset) => {
                    setPresetId(preset.id);
                    setRace(null);
                    applyCourse(preset);
                  }}
                />
              </div>
              <RacePicker
                selected={race}
                disabled={isCalculating}
                onSelect={(next) => {
                  setPresetId(null);
                  setRace(next);
                  applyCourse(next);
                }}
                onClear={editCourse}
              />
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="trail-time-distance"
                  label="Distance"
                  unit="km"
                  inputMode="decimal"
                  value={distance}
                  disabled={isCalculating}
                  error={errors.distance}
                  onChange={(value) => {
                    editCourse();
                    setDistance(value.replace(/[^\d.,\s]/g, "").slice(0, 6));
                  }}
                />
                <NumberField
                  id="trail-time-gain"
                  label="Dénivelé positif"
                  unit="m"
                  inputMode="numeric"
                  value={gain}
                  disabled={isCalculating}
                  error={errors.gain}
                  onChange={(value) => {
                    editCourse();
                    setGain(value.replace(/[^\d\s]/g, "").slice(0, 7));
                  }}
                />
              </div>
            </div>

            <fieldset className="space-y-3" disabled={isCalculating}>
              <legend className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Ton niveau</legend>
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Ce que tu connais">
                {PACE_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={paceMode === mode.id}
                    onClick={() => switchPaceMode(mode.id)}
                    className={`min-h-11 rounded-lg px-1 text-[13px] font-semibold leading-tight sm:text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:px-3 ${
                      paceMode === mode.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                <p id="trail-time-pace-legend" className="text-sm font-semibold text-foreground">{paceField.legend}</p>
                <div className="flex items-center gap-2" role="group" aria-labelledby="trail-time-pace-legend">
                  <PaceInput
                    label={paceField.firstLabel}
                    value={paceFirst}
                    placeholder={paceMode === "utmb" ? "Ex. 520" : undefined}
                    invalid={Boolean(errors.pace)}
                    onChange={(value) => {
                      setPaceFirst(keepDigits(value, paceField.firstDigits));
                      resetResult();
                    }}
                  />
                  {paceMode === "utmb" ? null : (
                    <>
                      <span className="font-bold text-muted-foreground">{paceMode === "pace" ? ":" : "min"}</span>
                      <PaceInput
                        label="Secondes"
                        value={paceSecond}
                        invalid={Boolean(errors.pace)}
                        onChange={(value) => {
                          setPaceSecond(keepDigits(value, 2));
                          resetResult();
                        }}
                      />
                      <span className="text-sm text-muted-foreground">{paceMode === "pace" ? "min/km" : "s"}</span>
                    </>
                  )}
                </div>
                <p id="trail-time-pace-hint" className="text-sm text-muted-foreground">{paceField.hint}</p>
                {errors.pace ? (
                  <p id="trail-time-pace-error" role="alert" className="text-sm font-medium text-pace-semantic-danger">
                    {errors.pace}
                  </p>
                ) : null}
              </div>
            </fieldset>

            <Button type="submit" disabled={isCalculating} aria-busy={isCalculating} className="h-12 w-full px-5">
              <span className={`inline-flex ${isCalculating ? "motion-safe:animate-bounce" : ""}`}>
                <RunnerIcon className="h-5 w-5" />
              </span>
              {isCalculating ? "Calcul en cours…" : "Calculer mon temps"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="flex min-w-0 flex-col border-brand-border bg-brand-surface/50">
        <CardContent className="flex min-h-72 flex-1 flex-col justify-center pb-7 pt-7 max-sm:px-4">
          {result ? (
            <div
              ref={resultRef}
              tabIndex={-1}
              aria-live="polite"
              className="min-w-0 scroll-mt-6 space-y-5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <TrailTimeResult result={result} />
            </div>
          ) : (
            <ToolResultWaiting
              isCalculating={isCalculating}
              eyebrow="À toi de jouer"
              title="Choisis ta course et ton niveau, puis lance le calcul."
              description="Ton temps et sa fourchette s’affichent ici."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function NumberField({
  id,
  label,
  unit,
  inputMode,
  value,
  disabled,
  error,
  onChange,
}: {
  id: string;
  label: string;
  unit: string;
  inputMode: "decimal" | "numeric";
  value: string;
  disabled: boolean;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">{label}</label>
      <div className="relative">
        <Input
          id={id}
          inputMode={inputMode}
          autoComplete="off"
          value={value}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 pr-10 text-lg font-bold tabular-nums"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          {unit}
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-pace-semantic-danger">{error}</p>
      ) : null}
    </div>
  );
}

function PaceInput({
  label,
  value,
  placeholder,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  invalid: boolean;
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
      aria-describedby={invalid ? "trail-time-pace-error" : "trail-time-pace-hint"}
      onChange={(event) => onChange(event.target.value)}
      className="h-12 max-w-[6rem] text-center text-lg font-bold tabular-nums placeholder:text-base placeholder:font-normal"
    />
  );
}

const primaryLinkClassName =
  "inline-flex min-h-12 w-full items-center justify-center rounded-md bg-brand px-5 text-center text-sm font-semibold text-brand-foreground transition hover:bg-brand-light";
const secondaryLinkClassName =
  "inline-flex min-h-11 w-full items-center justify-center text-center text-sm font-semibold text-brand hover:underline";

function TrailTimeResult({ result: { course, estimate } }: { result: Result }) {
  const { race } = course;
  const range = getTrailTimeRange(estimate.totalSeconds);
  // `checkpoints` lists the aid stations, then « Arrivée ».
  const passages = estimate.checkpoints.length > 1 ? estimate.checkpoints : [];
  const track = (target: "planner" | "race_page" | "carb_calculator") => () =>
    trackToolCtaClicked({ tool: "trail_time", target, sourceRace: race?.id });

  return (
    <>
      <div className="space-y-1 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Ton temps estimé</p>
        <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground sm:text-6xl">
          {formatDurationHm(estimate.totalSeconds)}
        </p>
        <p className="text-sm text-muted-foreground">
          Prévois entre <span className="font-semibold text-foreground">{formatDurationHm(range.lowSeconds)}</span> et{" "}
          <span className="font-semibold text-foreground">{formatDurationHm(range.highSeconds)}</span>, sans compter les pauses.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-center">
        <div className="min-w-0">
          <dt className="text-sm text-muted-foreground">Allure moyenne</dt>
          <dd className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{formatPaceMinPerKm(estimate.averagePaceMinPerKm)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muted-foreground">Km-effort</dt>
          <dd className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
            {formatKm(Math.round(getKmEffort(course.distanceKm, course.elevationGainM)))}
          </dd>
        </div>
      </dl>

      {passages.length ? (
        <div className="rounded-xl border border-border bg-card">
          <p className="border-b border-border px-4 py-2.5 text-sm font-semibold text-foreground">Tes passages aux ravitos</p>
          <ol className="max-h-56 divide-y divide-border overflow-y-auto" tabIndex={0} aria-label="Temps de passage">
            {passages.map((passage) => (
              <li key={`${passage.name}-${passage.distanceKm}`} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground">{passage.name}</span>
                  <span className="text-xs text-muted-foreground">km {formatKm(passage.distanceKm)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatDurationHm(passage.elapsedSeconds)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="space-y-1">
        {race && !race.hasPlannerGpx ? (
          <>
            <Link href={`/courses/${race.slug}` as Route} onClick={track("race_page")} className={primaryLinkClassName}>
              Voir la fiche de la course
            </Link>
            <Link href={CARB_CALCULATOR_PATH as Route} onClick={track("carb_calculator")} className={secondaryLinkClassName}>
              Combien de glucides par heure pour cette durée ?
            </Link>
          </>
        ) : (
          <>
            <Link
              href={(race ? `/race-planner?catalogRaceId=${encodeURIComponent(race.id)}` : "/race-planner") as Route}
              onClick={track("planner")}
              className={primaryLinkClassName}
            >
              Construire mon plan de course
            </Link>
            <Link
              href={(race ? `/courses/${race.slug}` : CARB_CALCULATOR_PATH) as Route}
              onClick={track(race ? "race_page" : "carb_calculator")}
              className={secondaryLinkClassName}
            >
              {race ? "Voir la fiche de la course" : "Combien de glucides par heure pour cette durée ?"}
            </Link>
          </>
        )}
      </div>
    </>
  );
}
