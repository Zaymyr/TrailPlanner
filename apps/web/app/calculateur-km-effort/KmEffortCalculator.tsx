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
import { getClimbRateRank, getItraLevel, getKmEffort } from "../../lib/km-effort";
import { trackToolCalculated, trackToolCtaClicked } from "../../lib/product-analytics";
import { TRAIL_TIME_CALCULATOR_PATH } from "../../lib/public-tools";
import { rememberFunnelSourceRace } from "../../lib/race-funnel-source";
import { handOverToolCourse, type ToolCourse } from "../../lib/tool-course";

const formatNumber = (value: number, digits = 1) => value.toLocaleString("fr-FR", { maximumFractionDigits: digits });

/** The catalogue as a reference: a climb rate alone means little to most runners. */
function describeClimbRate(climbRate: number, percentiles: number[]): string {
  const rank = getClimbRateRank(climbRate, percentiles);
  if (rank < 5) return "C’est l’un des parcours les plus plats, comparé aux courses de notre calendrier.";
  if (rank > 95) return "C’est l’un des parcours les plus raides, comparé aux courses de notre calendrier.";
  return `Ton parcours grimpe plus que ${rank} % des courses de notre calendrier.`;
}

export function KmEffortCalculator({
  climbRatePercentiles,
  comparisonHref,
}: {
  climbRatePercentiles: number[] | null;
  /** Section of the page that compares known courses, null when the catalogue has none. */
  comparisonHref: string | null;
}) {
  const [isCalculating, setIsCalculating] = useState(false);
  const [result, setResult] = useState<ToolCourse | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const resetResult = useCallback(() => setResult(null), []);
  const courseInput = useToolCourse(resetResult);

  const calculate = () => {
    setResult(null);
    const course = courseInput.read();
    if (!course) return;
    setIsCalculating(true);
    timerRef.current = setTimeout(() => {
      setIsCalculating(false);
      setResult(course);
      rememberFunnelSourceRace(course.race?.id);
      trackToolCalculated({ tool: "km_effort", input: course.race ? "race" : "figures", sourceRace: course.race?.id });
    }, TOOL_CALCULATION_DELAY_MS);
  };

  return (
    <ToolCalculator
      isCalculating={isCalculating}
      submitLabel="Calculer les km-effort"
      waitingTitle="Choisis ta course, puis lance le calcul."
      waitingDescription="Ses km-effort et son D+ par kilomètre s’affichent ici."
      result={
        result ? (
          <KmEffortResult course={result} climbRatePercentiles={climbRatePercentiles} comparisonHref={comparisonHref} />
        ) : null
      }
      onSubmit={calculate}
    >
      <ToolCourseFields course={courseInput} disabled={isCalculating} />
    </ToolCalculator>
  );
}

function KmEffortResult({
  course,
  climbRatePercentiles,
  comparisonHref,
}: {
  course: ToolCourse;
  climbRatePercentiles: number[] | null;
  comparisonHref: string | null;
}) {
  const { distanceKm, elevationGainM, race } = course;
  const kmEffort = getKmEffort(distanceKm, elevationGainM);
  const climbRate = elevationGainM / distanceKm;
  const { points } = getItraLevel(kmEffort);
  const track = (target: "trail_time_calculator" | "race_page") =>
    trackToolCtaClicked({ tool: "km_effort", target, sourceRace: race?.id });

  return (
    <>
      <div className="space-y-1 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">L’effort de cette course</p>
        <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground sm:text-6xl">
          {formatNumber(kmEffort)} <span className="text-2xl font-semibold sm:text-3xl">km-effort</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {formatNumber(distanceKm)} km + {elevationGainM.toLocaleString("fr-FR")} m de D+ ÷ 100
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-center">
        <div className="min-w-0">
          <dt className="text-sm text-muted-foreground">D+ par kilomètre</dt>
          <dd className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{formatNumber(climbRate, 0)} m</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muted-foreground">Barème ITRA</dt>
          <dd className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
            {points} {points > 1 ? "points" : "point"}
          </dd>
        </div>
      </dl>

      {climbRatePercentiles ? (
        <p className="text-center text-sm leading-6 text-muted-foreground">{describeClimbRate(climbRate, climbRatePercentiles)}</p>
      ) : null}

      <div className="space-y-1">
        <Link
          href={TRAIL_TIME_CALCULATOR_PATH as Route}
          onClick={() => {
            handOverToolCourse(course);
            track("trail_time_calculator");
          }}
          className={toolPrimaryLinkClassName}
        >
          Calculer mon temps sur cette course
        </Link>
        {race ? (
          <Link href={`/courses/${race.slug}` as Route} onClick={() => track("race_page")} className={toolSecondaryLinkClassName}>
            Voir la fiche de la course
          </Link>
        ) : comparisonHref ? (
          <a href={comparisonHref} className={toolSecondaryLinkClassName}>
            Comparer avec des courses connues
          </a>
        ) : null}
      </div>
    </>
  );
}
