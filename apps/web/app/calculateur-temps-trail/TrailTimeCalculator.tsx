"use client";

import type { Route } from "next";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  TOOL_CALCULATION_DELAY_MS,
  ToolCalculator,
  toolPrimaryLinkClassName,
  toolSecondaryLinkClassName,
} from "../../components/tools/ToolCalculator";
import { ToolCourseFields, useToolCourse } from "../../components/tools/ToolCourseFields";
import { ToolPaceFields, useToolPace } from "../../components/tools/ToolPaceFields";
import { CARB_CALCULATOR_PATH } from "../../lib/carb-calculator-embed";
import { getKmEffort } from "../../lib/km-effort";
import { trackToolCalculated, trackToolCtaClicked } from "../../lib/product-analytics";
import { rememberFunnelSourceRace } from "../../lib/race-funnel-source";
import { CUTOFF_CALCULATOR_PATH } from "../../lib/public-tools";
import { handOverToolCourse, type ToolCourse, type ToolPaceInput } from "../../lib/tool-course";
import { getTrailTimeRange } from "../../lib/trail-time-calculator";
import {
  estimateCourseTime,
  formatDurationHm,
  formatPaceMinPerKm,
  type QuickEstimateResult,
} from "../(planner)/race-planner/utils/quick-estimate";
import { storeQuickEstimateInputs } from "../(planner)/race-planner/utils/quick-estimate-storage";

type Result = { course: ToolCourse; estimate: QuickEstimateResult; pace: ToolPaceInput };

const formatKm = (km: number) => km.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/**
 * A catalogue race is computed by the server, which knows its profile and its aid
 * stations. Without an answer the published distance and D+ give the total time.
 */
async function estimateCourse(course: ToolCourse, flatPaceMinPerKm: number): Promise<QuickEstimateResult | null> {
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
  const [error, setError] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const calculationIdRef = useRef(0);

  // A calculation still running when the page is left must not write its result.
  useEffect(() => () => void (calculationIdRef.current += 1), []);

  // Any change hides the result until the runner asks for a new calculation.
  const resetResult = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);
  const paceInput = useToolPace(resetResult);
  const courseInput = useToolCourse(resetResult);

  const calculate = async () => {
    const course = courseInput.read();
    const flatPace = paceInput.read();
    resetResult();
    if (!course || flatPace === null) return;

    const { race } = course;
    const calculationId = (calculationIdRef.current += 1);
    setIsCalculating(true);
    const [estimate] = await Promise.all([
      estimateCourse(course, flatPace),
      new Promise((resolve) => setTimeout(resolve, TOOL_CALCULATION_DELAY_MS)),
    ]);
    if (calculationId !== calculationIdRef.current) return;
    setIsCalculating(false);
    if (!estimate) {
      setError("Impossible de calculer ce temps. Vérifie la distance et le dénivelé.");
      return;
    }
    const pace = paceInput.input;
    setResult({ course, estimate, pace });
    storeQuickEstimateInputs({ flatPaceMinPerKm: flatPace, utmbIndex: pace.mode === "utmb" ? Number(pace.first) : null });
    rememberFunnelSourceRace(race?.id);
    trackToolCalculated({ tool: "trail_time", input: pace.mode, sourceRace: race?.id });
  };

  return (
    <ToolCalculator
      isCalculating={isCalculating}
      submitLabel="Calculer mon temps"
      waitingTitle="Choisis ta course et ton niveau, puis lance le calcul."
      waitingDescription="Ton temps et sa fourchette s’affichent ici."
      result={result ? <TrailTimeResult result={result} /> : null}
      onSubmit={calculate}
    >
      <ToolCourseFields course={courseInput} disabled={isCalculating} />

      <ToolPaceFields pace={paceInput} disabled={isCalculating} />
      {error ? <p role="alert" className="text-sm font-medium text-pace-semantic-danger">{error}</p> : null}
    </ToolCalculator>
  );
}

function TrailTimeResult({ result: { course, estimate, pace } }: { result: Result }) {
  const { race } = course;
  const range = getTrailTimeRange(estimate.totalSeconds);
  // `checkpoints` lists the aid stations, then « Arrivée ».
  const passages = estimate.checkpoints.length > 1 ? estimate.checkpoints : [];
  const track = (target: "planner" | "race_page" | "carb_calculator" | "cutoff_calculator") => () =>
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
        <Link
          href={(race ? `/race-planner?catalogRaceId=${encodeURIComponent(race.id)}` : "/race-planner") as Route}
          onClick={track("planner")}
          className={toolPrimaryLinkClassName}
        >
          Construire mon plan de course
        </Link>
        <Link
          href={CUTOFF_CALCULATOR_PATH as Route}
          onClick={() => {
            handOverToolCourse({ ...course, pace });
            track("cutoff_calculator")();
          }}
          className={toolSecondaryLinkClassName}
        >
          Est-ce que je passe les barrières horaires ?
        </Link>
        <Link
          href={CARB_CALCULATOR_PATH as Route}
          onClick={() => {
            handOverToolCourse({ ...course, durationHours: estimate.totalSeconds / 3600 });
            track("carb_calculator")();
          }}
          className={toolSecondaryLinkClassName}
        >
          Combien de glucides par heure pour cette durée ?
        </Link>
        {race ? (
          <Link href={`/courses/${race.slug}` as Route} onClick={track("race_page")} className={toolSecondaryLinkClassName}>
            Voir la fiche de la course
          </Link>
        ) : null}
      </div>
    </>
  );
}
