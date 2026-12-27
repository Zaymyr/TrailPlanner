/**
 * Public cutoff calculator (`/calculateur-barrieres-horaires`): places the cutoffs typed by
 * the runner in time, then compares them with the passages of `estimateCourseTime`, the
 * engine of the course pages, the time calculator and the planner.
 */
import { clockToMinutes, toRaceDayClock } from "@trailplanner/shared";

import {
  FLAT_PACE_MAX,
  FLAT_PACE_MIN,
  estimateCourseTime,
  type QuickEstimateCourse,
} from "../app/(planner)/race-planner/utils/quick-estimate";
import { getKmEffort } from "./km-effort";
import { TRAIL_TIME_RANGE_RATIO } from "./trail-time-calculator";

const DAY_MINUTES = 24 * 60;

/** Intermediate cutoffs one course can hold; the longest ones of the catalogue have ten. */
export const CUTOFF_LIMIT = 15;
/** Last day offered for a cutoff: the longest non-stop races last six days. */
export const CUTOFF_MAX_DAY_OFFSET = 6;

/**
 * From this effort a cutoff can fall more than 24 hours after the start, and its clock alone no
 * longer says which day it is: « départ 5 h, arrivée 12 h » means 55 hours on a 170 km race.
 */
export const MULTI_DAY_KM_EFFORT = 100;
/**
 * Shortest plausible time before a cutoff, in minutes per km-effort, used only to guess its day
 * on such a course. The strictest finish cutoff of the catalogue leaves 7.9 (read on 2026-12-27).
 * An intermediate one can be stricter, so only a pace faster than the winner's is ruled out.
 */
const PLAUSIBLE_FINISH_MIN_PER_KM_EFFORT = 7;
const PLAUSIBLE_CUTOFF_MIN_PER_KM_EFFORT = 4;

export type CutoffCourse = { distanceKm: number; elevationGainM: number };

/** A cutoff as the runner knows it. `dayOffset` stays null until the day is chosen or published. */
export type CutoffInput = { distanceKm: number; time: string; dayOffset: number | null };

export type CutoffPlacement =
  | { limitMinutes: number; dayOffset: number; error: null }
  | { limitMinutes: null; dayOffset: null; error: "time" | "before_start" | "before_previous" };

export const isMultiDayCourse = (course: CutoffCourse) =>
  getKmEffort(course.distanceKm, course.elevationGainM) >= MULTI_DAY_KM_EFFORT;

/** Minutes between the start and every cutoff, in the order received. Without a day, the first plausible one is used. */
export function placeCutoffs(startTime: string, course: CutoffCourse, cutoffs: readonly CutoffInput[]): CutoffPlacement[] {
  const startMinute = clockToMinutes(startTime);
  const placements: CutoffPlacement[] = cutoffs.map(() => ({ limitMinutes: null, dayOffset: null, error: "time" }));
  if (startMinute === null) return placements;

  const kmEffort = getKmEffort(course.distanceKm, course.elevationGainM);
  let previous = 0;
  cutoffs
    .map((cutoff, index) => ({ cutoff, index }))
    .sort((left, right) => left.cutoff.distanceKm - right.cutoff.distanceKm)
    .forEach(({ cutoff, index }) => {
      const minute = clockToMinutes(cutoff.time);
      if (minute === null) return;

      let limitMinutes = minute - startMinute + (cutoff.dayOffset ?? 0) * DAY_MINUTES;
      if (cutoff.dayOffset === null) {
        const isFinish = cutoff.distanceKm >= course.distanceKm;
        const plausibleMinutes = isMultiDayCourse(course)
          ? kmEffort *
            Math.min(1, cutoff.distanceKm / course.distanceKm) *
            (isFinish ? PLAUSIBLE_FINISH_MIN_PER_KM_EFFORT : PLAUSIBLE_CUTOFF_MIN_PER_KM_EFFORT)
          : 0;
        while (limitMinutes < Math.max(1, previous, plausibleMinutes)) limitMinutes += DAY_MINUTES;
      }
      if (limitMinutes <= 0 || limitMinutes < previous) {
        placements[index] = {
          limitMinutes: null,
          dayOffset: null,
          error: limitMinutes <= 0 ? "before_start" : "before_previous",
        };
        return;
      }
      previous = limitMinutes;
      placements[index] = {
        limitMinutes,
        dayOffset: Math.floor((startMinute + limitMinutes) / DAY_MINUTES),
        error: null,
      };
    });
  return placements;
}

export type PlacedCutoff = { distanceKm: number; limitMinutes: number };

/** `tight`: the estimate passes, but not its high bound (10 % slower). */
export type CutoffStatus = "ok" | "tight" | "late";

export type CutoffPassage = PlacedCutoff & {
  passageMinutes: number;
  /** Time left at the cutoff, before any stop. Negative when the runner arrives after it. */
  marginMinutes: number;
  status: CutoffStatus;
};

export type CutoffPlan = {
  totalMinutes: number;
  /** False when the climb is spread evenly because the profile of the course is unknown. */
  usesProfile: boolean;
  /** In course order. */
  passages: CutoffPassage[];
  /** Slowest flat pace (min/km) that passes every cutoff without a stop, null when none of the accepted paces does. */
  slowestFlatPaceMinPerKm: number | null;
};

function readPassages(course: QuickEstimateCourse, flatPaceMinPerKm: number, cutoffs: readonly PlacedCutoff[]) {
  const estimate = estimateCourseTime(
    { ...course, aidStations: cutoffs.map(({ distanceKm }) => ({ name: "", distanceKm })) },
    flatPaceMinPerKm,
  );
  if (!estimate) return null;
  const passages = cutoffs.map((cutoff): CutoffPassage => {
    const checkpoint = estimate.checkpoints.find(({ distanceKm }) => distanceKm >= cutoff.distanceKm);
    // Whole minutes, so the clocks and the margin shown always add up.
    const passageMinutes = Math.round((checkpoint?.elapsedSeconds ?? estimate.totalSeconds) / 60);
    const marginMinutes = cutoff.limitMinutes - passageMinutes;
    return {
      ...cutoff,
      passageMinutes,
      marginMinutes,
      status: marginMinutes < 0 ? "late" : marginMinutes < passageMinutes * TRAIL_TIME_RANGE_RATIO ? "tight" : "ok",
    };
  });
  return { totalMinutes: Math.round(estimate.totalSeconds / 60), passages };
}

const PACE_STEP_SECONDS = 5;

function findSlowestFlatPace(course: QuickEstimateCourse, cutoffs: readonly PlacedCutoff[]): number | null {
  const passes = (steps: number) =>
    readPassages(course, (steps * PACE_STEP_SECONDS) / 60, cutoffs)?.passages.every(({ marginMinutes }) => marginMinutes >= 0) ??
    false;
  let fastest = (FLAT_PACE_MIN * 60) / PACE_STEP_SECONDS;
  let slowest = (FLAT_PACE_MAX * 60) / PACE_STEP_SECONDS;
  if (!passes(fastest)) return null;
  while (fastest < slowest) {
    const middle = Math.ceil((fastest + slowest) / 2);
    if (passes(middle)) fastest = middle;
    else slowest = middle - 1;
  }
  return (fastest * PACE_STEP_SECONDS) / 60;
}

export function buildCutoffPlan(
  course: QuickEstimateCourse,
  flatPaceMinPerKm: number,
  cutoffs: readonly PlacedCutoff[],
): CutoffPlan | null {
  const ordered = [...cutoffs].sort((left, right) => left.distanceKm - right.distanceKm);
  const plan = ordered.length ? readPassages(course, flatPaceMinPerKm, ordered) : null;
  return (
    plan && {
      ...plan,
      usesProfile: Boolean(course.points?.length),
      slowestFlatPaceMinPerKm: findSlowestFlatPace(course, ordered),
    }
  );
}

/** The cutoff to watch: the smallest margin, the first one on the course when two are equal. */
export function getTightestPassage(passages: readonly CutoffPassage[]): CutoffPassage {
  return passages.reduce((tightest, passage) => (passage.marginMinutes < tightest.marginMinutes ? passage : tightest));
}

/** « 14:30 », or « J+1 · 02:10 » after midnight. */
export function formatRaceClock(startTime: string, elapsedMinutes: number): string {
  const clock = toRaceDayClock(startTime, null, elapsedMinutes);
  if (!clock) return "";
  return clock.dayOffset ? `J+${clock.dayOffset} · ${clock.time}` : clock.time;
}

/**
 * Finish cutoffs of 53 formats of the catalogue with a published start and finish cutoff, in
 * minutes per km-effort: the middle half and the median (read on 2026-12-27). Loops run for a
 * fixed time and formats that share the cutoff of a longer race are left out.
 */
export const USUAL_FINISH_CUTOFF = { low: 8, median: 9.4, high: 10.5, raceCount: 53 } as const;

const EXAMPLE_STEP_MINUTES = 15;

/** Invented cutoffs, close to the usual ones, so the first calculation works before the runner types theirs. */
export function buildExampleCutoffs(course: CutoffCourse, startTime: string): (CutoffInput & { dayOffset: number })[] {
  const kmEffort = getKmEffort(course.distanceKm, course.elevationGainM);
  const shares = course.distanceKm < 10 ? [1] : course.distanceKm < 50 ? [0.6, 1] : [0.35, 0.7, 1];
  return shares.flatMap((share) => {
    const minutes = kmEffort * share * (share === 1 ? 10 : 9);
    const clock = toRaceDayClock(startTime, null, Math.ceil(minutes / EXAMPLE_STEP_MINUTES) * EXAMPLE_STEP_MINUTES);
    return clock
      ? [{
          distanceKm: share === 1 ? course.distanceKm : Math.round(course.distanceKm * share),
          time: clock.time,
          dayOffset: clock.dayOffset,
        }]
      : [];
  });
}
