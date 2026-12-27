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
import { StatusBadge, type StatusTone } from "../../components/ui/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { CARB_CALCULATOR_PATH } from "../../lib/carb-calculator-embed";
import {
  buildCutoffPlan,
  formatRaceClock,
  getTightestPassage,
  type CutoffPassage,
  type CutoffPlan,
  type CutoffStatus,
} from "../../lib/cutoff-calculator";
import { trackToolCalculated, trackToolCtaClicked } from "../../lib/product-analytics";
import { RACE_CUTOFFS_PATH } from "../../lib/race-cutoffs-contract";
import { rememberFunnelSourceRace } from "../../lib/race-funnel-source";
import { handOverToolCourse, type HandedOverToolCourse, type ToolCourse } from "../../lib/tool-course";
import { FLAT_PACE_MAX, formatDurationHm, formatPaceMinPerKm } from "../(planner)/race-planner/utils/quick-estimate";
import { storeQuickEstimateInputs } from "../(planner)/race-planner/utils/quick-estimate-storage";
import { CutoffFields } from "./CutoffFields";
import { useCutoffInput, type ReadCutoff } from "./useCutoffInput";

type Result = { course: ToolCourse; startTime: string; plan: CutoffPlan; cutoffs: ReadCutoff[]; flatPaceMinPerKm: number };

const formatKm = (km: number) => km.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const formatMinutes = (minutes: number) => formatDurationHm(Math.abs(minutes) * 60);

const STATUS_BADGES: Record<CutoffStatus, { tone: StatusTone; label: string }> = {
  ok: { tone: "success", label: "Ça passe" },
  tight: { tone: "warning", label: "Serré" },
  late: { tone: "danger", label: "Trop tard" },
};

/**
 * A catalogue race is computed by the server, which knows its profile. Without an answer
 * the published distance and D+ spread the climb evenly.
 */
async function calculatePlan(course: ToolCourse, flatPaceMinPerKm: number, cutoffs: ReadCutoff[]): Promise<CutoffPlan | null> {
  const placed = cutoffs.map(({ distanceKm, limitMinutes }) => ({ distanceKm, limitMinutes }));
  if (course.race) {
    try {
      const response = await fetch(RACE_CUTOFFS_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogRaceId: course.race.id, flatPaceMinPerKm, cutoffs: placed }),
      });
      if (response.ok) return (await response.json()) as CutoffPlan;
    } catch {
      // Fall through to the local calculation.
    }
  }
  return buildCutoffPlan(
    { distanceKm: course.distanceKm, elevationGainM: course.elevationGainM, elevationLossM: null },
    flatPaceMinPerKm,
    placed,
  );
}

export function CutoffCalculator() {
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
  const { change: changePace } = paceInput;
  const takeHandedOverPace = useCallback(
    (course: HandedOverToolCourse) => {
      if (course.pace) changePace(course.pace);
    },
    [changePace],
  );
  const courseInput = useToolCourse(resetResult, takeHandedOverPace);
  const cutoffInput = useCutoffInput(courseInput, resetResult);

  const calculate = async () => {
    const course = courseInput.read();
    const flatPaceMinPerKm = paceInput.read();
    const cutoffs = course && cutoffInput.read(course);
    resetResult();
    if (!course || flatPaceMinPerKm === null || !cutoffs) return;

    const { race } = course;
    const calculationId = (calculationIdRef.current += 1);
    setIsCalculating(true);
    const [plan] = await Promise.all([
      calculatePlan(course, flatPaceMinPerKm, cutoffs),
      new Promise((resolve) => setTimeout(resolve, TOOL_CALCULATION_DELAY_MS)),
    ]);
    if (calculationId !== calculationIdRef.current) return;
    setIsCalculating(false);
    if (!plan) {
      setError("Impossible de calculer tes passages. Vérifie la distance et le dénivelé.");
      return;
    }
    const pace = paceInput.input;
    setResult({ course, startTime: cutoffInput.startTime, plan, cutoffs, flatPaceMinPerKm });
    storeQuickEstimateInputs({ flatPaceMinPerKm, utmbIndex: pace.mode === "utmb" ? Number(pace.first) : null });
    rememberFunnelSourceRace(race?.id);
    trackToolCalculated({ tool: "cutoffs", input: pace.mode, sourceRace: race?.id });
  };

  return (
    <ToolCalculator
      isCalculating={isCalculating}
      submitLabel="Calculer mes marges"
      waitingTitle="Recopie les barrières de ta course, puis lance le calcul."
      waitingDescription="Ta marge à chaque barrière s’affiche ici."
      result={result ? <CutoffResult result={result} /> : null}
      onSubmit={calculate}
    >
      <ToolCourseFields course={courseInput} disabled={isCalculating} />
      <CutoffFields cutoffs={cutoffInput} disabled={isCalculating} />
      <ToolPaceFields pace={paceInput} disabled={isCalculating} />
      {error ? <p role="alert" className="text-sm font-medium text-pace-semantic-danger">{error}</p> : null}
    </ToolCalculator>
  );
}

function CutoffResult({ result: { course, startTime, plan, cutoffs, flatPaceMinPerKm } }: { result: Result }) {
  const { race } = course;
  const tightest = getTightestPassage(plan.passages);
  const isFinish = (passage: CutoffPassage) => passage.distanceKm >= course.distanceKm;
  const getName = (passage: CutoffPassage) =>
    isFinish(passage)
      ? "Arrivée"
      : cutoffs.find(({ distanceKm }) => distanceKm === passage.distanceKm)?.name ?? `Km ${formatKm(passage.distanceKm)}`;
  const place = isFinish(tightest) ? "à l’arrivée" : `au km ${formatKm(tightest.distanceKm)}`;
  const track = (target: "planner" | "race_page" | "carb_calculator") => () =>
    trackToolCtaClicked({ tool: "cutoffs", target, sourceRace: race?.id });

  return (
    <>
      <div className="space-y-1 text-center">
        <p
          className={`text-xs font-bold uppercase tracking-[0.14em] ${tightest.status === "late" ? "text-pace-semantic-danger" : "text-brand"}`}
        >
          {tightest.status === "late" ? "Ça ne passe pas" : "Ta marge la plus faible"}
        </p>
        <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground sm:text-6xl">
          {formatMinutes(tightest.marginMinutes)}
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          {tightest.status === "late" ? (
            <>de retard {place}, sans compter tes arrêts.</>
          ) : (
            <>
              {place}. C’est tout le temps dont tu disposes pour tes arrêts jusque-là.
              {tightest.status === "tight" ? (
                <> C’est serré : notre estimation peut se tromper de {formatMinutes(Math.round(tightest.passageMinutes * 0.1))} à cet endroit.</>
              ) : null}
            </>
          )}
        </p>
      </div>

      <Table containerClassName="bg-card" className="max-[359px]:!text-xs">
        <caption className="sr-only">Heure de passage estimée, heure limite et marge à chaque barrière</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className="!px-3 max-[359px]:!px-2">Barrière</TableHead>
            <TableHead scope="col" className="!px-1.5 text-right sm:!px-2">Passage</TableHead>
            <TableHead scope="col" className="!px-1.5 text-right sm:!px-2">Limite</TableHead>
            <TableHead scope="col" className="!px-3 max-[359px]:!px-2 text-right">Marge</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {plan.passages.map((passage) => (
            <TableRow key={`${passage.distanceKm}-${passage.limitMinutes}`} className="hover:bg-transparent">
              <th scope="row" className="px-3 py-2.5 text-left font-medium max-[359px]:px-2 text-foreground">
                {getName(passage)}
                {getName(passage).startsWith("Km ") ? null : (
                  <span className="block text-xs font-normal text-muted-foreground">km {formatKm(passage.distanceKm)}</span>
                )}
              </th>
              <ClockCell startTime={startTime} minutes={passage.passageMinutes} />
              <ClockCell startTime={startTime} minutes={passage.limitMinutes} />
              <TableCell className="whitespace-nowrap !px-3 max-[359px]:!px-2 !py-2.5 text-right tabular-nums">
                <span className="block font-semibold text-foreground">
                  {passage.marginMinutes < 0 ? "−" : ""}
                  {formatMinutes(passage.marginMinutes)}
                </span>
                <StatusBadge tone={STATUS_BADGES[passage.status].tone} dot={false} className="!px-2 !text-[11px]">
                  {STATUS_BADGES[passage.status].label}
                </StatusBadge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="space-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
        <p><SlowestPaceSentence slowest={plan.slowestFlatPaceMinPerKm} current={flatPaceMinPerKm} /></p>
        {plan.usesProfile ? null : (
          <p>Le D+ est réparti également sur le parcours. Si ta course monte surtout au début, garde plus de marge aux premières barrières.</p>
        )}
      </div>

      <div className="space-y-1">
        <Link
          href={(race ? `/race-planner?catalogRaceId=${encodeURIComponent(race.id)}` : "/race-planner") as Route}
          onClick={track("planner")}
          className={toolPrimaryLinkClassName}
        >
          Construire mon plan de course
        </Link>
        <Link
          href={CARB_CALCULATOR_PATH as Route}
          onClick={() => {
            handOverToolCourse({ ...course, durationHours: plan.totalMinutes / 60 });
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

/** « J+1 » goes on its own line: the clock stays readable on a phone. */
function ClockCell({ startTime, minutes }: { startTime: string; minutes: number }) {
  const [day, clock] = formatRaceClock(startTime, minutes).split(" · ");
  return (
    <TableCell className="whitespace-nowrap !px-1.5 !py-2.5 text-right tabular-nums sm:!px-2">
      {clock ?? day}
      {clock ? <span className="block text-xs text-muted-foreground">{day}</span> : null}
    </TableCell>
  );
}

function SlowestPaceSentence({ slowest, current }: { slowest: number | null; current: number }) {
  if (slowest === null) {
    return <>Aucune allure ne passe ces barrières. Vérifie les heures, les jours et la distance.</>;
  }
  const pace = <span className="font-semibold text-foreground">{formatPaceMinPerKm(slowest)}</span>;
  if (slowest >= FLAT_PACE_MAX) return <>Même à {pace} sur le plat, tu passes toutes les barrières, sans t’arrêter.</>;
  return slowest < current ? (
    <>Pour tout passer sans t’arrêter, il te faudrait au moins {pace} sur le plat, au lieu de {formatPaceMinPerKm(current)}.</>
  ) : (
    <>L’allure limite est de {pace} sur le plat, sans aucun arrêt. En dessous de cette vitesse, une barrière au moins ne passe plus.</>
  );
}
