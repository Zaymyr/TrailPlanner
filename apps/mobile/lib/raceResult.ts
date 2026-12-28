import type { PlanRow } from '../components/plans/types';
import { parseCatalogDate } from './catalogVisibility';
import { isDemoRaceEventId } from './demoRace';
import { buildStoredRacePlanFromRow, type PlanSummaryRow } from './planSummary';
import { normalizeStoredPlanValues } from './raceLivePlan';
import { solveFlatPace, type FlatPaceSolution, type RaceResultStatus } from './raceResultShared';
import { buildPlanSectionSummary } from '../../../packages/shared/src/plan-timeline/section-summary';

/** The question stays in "Mes courses" for three months after the race. */
export const RACE_RESULT_WINDOW_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_FINISH_MINUTES = 14 * 24 * 60;

export type RaceResult = {
  raceId: string;
  status: RaceResultStatus;
  finishMinutes: number | null;
  stopMinutes: number | null;
};

export type PlanRaceTimes = { movingMinutes: number; stopMinutes: number; totalMinutes: number };

type PaceOptions = {
  /** Overrides the pace of the plan. */
  paceMinPerKm?: number;
  /** The per-section adjustments belong to one course: a pace meant for other races leaves them out. */
  ignoreAdjustments?: boolean;
};

/** Times of a stored plan, from the same engine as the plan itself (profile, fatigue, sections). */
export function computePlanTimes(plan: PlanRow, options: PaceOptions = {}): PlanRaceTimes {
  const stored = buildStoredRacePlanFromRow(plan as PlanSummaryRow);
  const normalized = normalizeStoredPlanValues(stored);
  const values = options.ignoreAdjustments ? { ...normalized, sectionSegments: undefined } : normalized;
  const planSpeedKph =
    values.paceType === 'pace'
      ? 60 / Math.max(values.paceMinutes + values.paceSeconds / 60, 0.01)
      : Math.max(values.speedKph, 0.1);
  const baseSpeedKph = options.paceMinPerKm ? 60 / options.paceMinPerKm : planSpeedKph;

  let movingMinutes = 0;
  let stopMinutes = 0;
  for (let index = 0; index < values.aidStations.length - 1; index += 1) {
    const summary = buildPlanSectionSummary({
      values,
      elevationProfile: stored.elevationProfile ?? [],
      baseSpeedKph,
      target: index === 0 ? 'start' : index,
    });
    if (!summary) continue;
    const pauseMinutes = Math.max(0, values.aidStations[index].pauseMinutes ?? 0);
    movingMinutes += summary.durationMin - pauseMinutes;
    stopMinutes += pauseMinutes;
  }
  return { movingMinutes, stopMinutes, totalMinutes: movingMinutes + stopMinutes };
}

/** Flat pace that would have made this plan predict `movingMinutes`. */
export function solvePlanFlatPace(plan: PlanRow, movingMinutes: number): FlatPaceSolution {
  return solveFlatPace(movingMinutes, (paceMinPerKm) =>
    computePlanTimes(plan, { paceMinPerKm, ignoreAdjustments: true }).movingMinutes);
}

export type RaceComparison = {
  plannedMinutes: number;
  /** Real time minus planned time. */
  gapMinutes: number;
  /** Flat pace of the race really run; `null` when the time does not fit the course. */
  realPaceMinPerKm: number | null;
};

export function compareRaceResult(plan: PlanRow, finishMinutes: number, stopMinutes: number): RaceComparison {
  const planned = computePlanTimes(plan);
  const realPace = solvePlanFlatPace(plan, finishMinutes - stopMinutes);
  return {
    plannedMinutes: Math.round(planned.totalMinutes),
    gapMinutes: Math.round(finishMinutes - planned.totalMinutes),
    realPaceMinPerKm: realPace.kind === 'solved' ? realPace.paceMinPerKm : null,
  };
}

function startOfDayMs(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
}

function daysSinceRace(raceDate: string | null | undefined, now: Date) {
  const date = raceDate ? parseCatalogDate(raceDate) : null;
  return date ? Math.round((startOfDayMs(now) - startOfDayMs(date)) / DAY_MS) : null;
}

/** The store review waits this long for the result of a race before the usual prompts come back. */
const REVIEW_WAIT_DAYS = 14;

export function hasRecentRace(
  plans: readonly { races?: { race_date?: string | null } | null }[],
  now = new Date(),
): boolean {
  return plans.some((plan) => {
    const days = daysSinceRace(plan.races?.race_date, now);
    return days != null && days >= 0 && days <= REVIEW_WAIT_DAYS;
  });
}

function hasCourseFigures(plan: PlanRow) {
  return (plan.planner_values?.raceDistanceKm ?? 0) > 0;
}

/**
 * The latest race of the runner that is over and planned here. A race lasting several days is only asked
 * about once its planned duration has passed. A race not run (`dns`) leaves room for the previous one.
 */
export function pickRaceForResult(
  plans: readonly PlanRow[],
  results: readonly RaceResult[],
  now = new Date(),
): { plan: PlanRow; result: RaceResult | null } | null {
  const resultByRace = new Map(results.map((result) => [result.raceId, result]));
  const candidates = plans
    .flatMap((plan) => {
      if (!plan.race_id || !plan.races || !hasCourseFigures(plan)) return [];
      if (isDemoRaceEventId(plan.races.race_events?.id)) return [];
      const days = daysSinceRace(plan.races.race_date, now);
      if (days == null || days < 1 || days > RACE_RESULT_WINDOW_DAYS) return [];
      return [{ plan, days, raceId: plan.race_id }];
    })
    .sort((left, right) => left.days - right.days || right.plan.updated_at.localeCompare(left.plan.updated_at));

  for (const { plan, days, raceId } of candidates) {
    const result = resultByRace.get(raceId) ?? null;
    if (result?.status === 'dns') continue;
    if (!result && days < 1 + Math.floor(computePlanTimes(plan).totalMinutes / (24 * 60))) continue;
    return { plan, result };
  }
  return null;
}

/** Many formats are only named by their distance ("60 km"): the event name is then the one the runner knows. */
export function getRaceResultName(plan: PlanRow): string {
  const formatName = plan.races?.name.trim() ?? '';
  if (formatName && !/^\d/.test(formatName)) return formatName;
  return plan.races?.race_events?.name || formatName || plan.name;
}

export type FinishTimeError = 'missing' | 'invalid' | 'stops' | 'too-fast';

/** Reads the typed time. A time too slow for the engine is a real one: it is kept, without a pace. */
export function parseFinishTime(
  plan: PlanRow,
  input: { hours: string; minutes: string; stopMinutes: number },
): { finishMinutes: number } | { error: FinishTimeError } {
  const hoursText = input.hours.trim();
  const minutesText = input.minutes.trim();
  if (!hoursText && !minutesText) return { error: 'missing' };
  if (!/^\d{0,3}$/.test(hoursText) || !/^\d{0,2}$/.test(minutesText)) return { error: 'invalid' };
  const minutes = Number(minutesText || 0);
  const finishMinutes = Number(hoursText || 0) * 60 + minutes;
  if (minutes > 59 || finishMinutes < 1 || finishMinutes > MAX_FINISH_MINUTES) return { error: 'invalid' };
  if (solvePlanFlatPace(plan, finishMinutes).kind === 'too-fast') return { error: 'too-fast' };
  if (
    input.stopMinutes >= finishMinutes ||
    solvePlanFlatPace(plan, finishMinutes - input.stopMinutes).kind === 'too-fast'
  ) return { error: 'stops' };
  return { finishMinutes };
}

export const STOP_CHOICES_MINUTES = [0, 10, 20, 40, 60, 120] as const;

/** Stop choice closest to what the plan expected. */
export function closestStopChoice(plannedStopMinutes: number): number {
  return STOP_CHOICES_MINUTES.reduce<number>(
    (best, choice) =>
      Math.abs(choice - plannedStopMinutes) < Math.abs(best - plannedStopMinutes) ? choice : best,
    STOP_CHOICES_MINUTES[0],
  );
}

export function formatFlatPace(paceMinPerKm: number): string {
  const totalSeconds = Math.round(paceMinPerKm * 60);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

/** Pace handed over to plan creation through the route; anything out of range is ignored. */
export function readFlatPaceParam(value: string | string[] | undefined): number | null {
  const pace = typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(pace) && pace >= 3 && pace <= 15 ? pace : null;
}
