/**
 * Public trail time calculator (`/calculateur-temps-trail`): input parsing and the
 * figures shown around the estimate. The estimate itself always comes from
 * `estimateCourseTime`, the engine of the course pages and the planner.
 */
import { getKmEffort } from "./km-effort";
import {
  FLAT_PACE_MAX,
  FLAT_PACE_MIN,
  REFERENCE_FLAT_PACES,
  UTMB_INDEX_MAX,
  UTMB_INDEX_MIN,
  estimateCourseTime,
  flatPaceFromUtmbIndex,
  isValidFlatPace,
} from "../app/(planner)/race-planner/utils/quick-estimate";

export type FlatPaceMode = "pace" | "flat10k" | "utmb";

const FLAT_REFERENCE_KM = 10;

/**
 * Comfortable flat pace (min/km) from the active input: a pace, a 10 km time or a
 * UTMB Index (`first` alone). Null when the input is empty or out of range.
 */
export function readFlatPace(mode: FlatPaceMode, first: string, second: string): number | null {
  if (!/^\d+$/.test(first.trim())) return null;
  const firstValue = Number(first);
  if (mode === "utmb") {
    return firstValue >= UTMB_INDEX_MIN && firstValue <= UTMB_INDEX_MAX ? flatPaceFromUtmbIndex(firstValue) : null;
  }
  const seconds = second.trim() ? Number(second) : 0;
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 59) return null;
  const minutes = firstValue + seconds / 60;
  const pace = mode === "pace" ? minutes : minutes / FLAT_REFERENCE_KM;
  return isValidFlatPace(pace) ? pace : null;
}

export const FLAT_PACE_ERRORS: Record<FlatPaceMode, string> = {
  pace: `Indique ton allure sur le plat, entre ${FLAT_PACE_MIN}:00 et ${FLAT_PACE_MAX}:00 /km.`,
  flat10k: "Indique ton temps sur 10 km plat, entre 30 min et 2 h 30.",
  utmb: `Indique ton indice UTMB, entre ${UTMB_INDEX_MIN} et ${UTMB_INDEX_MAX}.`,
};

/** Spread shown around an estimate: two runners with the same flat pace do not climb alike. */
export const TRAIL_TIME_RANGE_RATIO = 0.1;

/** Low and high bounds in seconds, rounded to 5 minutes from two hours and to the minute below. */
export function getTrailTimeRange(totalSeconds: number): { lowSeconds: number; highSeconds: number } {
  const step = totalSeconds >= 2 * 3600 ? 300 : 60;
  // Whole seconds first: 3600 × 1.1 is slightly above 3960 in floating point and would gain a full step.
  const margin = Math.round(totalSeconds * TRAIL_TIME_RANGE_RATIO);
  return {
    lowSeconds: Math.floor((totalSeconds - margin) / step) * step,
    highSeconds: Math.ceil((totalSeconds + margin) / step) * step,
  };
}

/** Typical formats of the published table of times. */
const TRAIL_TIME_TABLE_COURSES = [
  { distanceKm: 10, elevationGainM: 400 },
  { distanceKm: 20, elevationGainM: 1000 },
  { distanceKm: 30, elevationGainM: 1500 },
  { distanceKm: 42, elevationGainM: 2000 },
  { distanceKm: 50, elevationGainM: 2500 },
  { distanceKm: 80, elevationGainM: 4500 },
  { distanceKm: 100, elevationGainM: 5000 },
  { distanceKm: 170, elevationGainM: 10000 },
] as const;

export type TrailTimeTableRow = {
  distanceKm: number;
  elevationGainM: number;
  kmEffort: number;
  times: { key: string; totalSeconds: number }[];
};

export function buildTrailTimeTable(): TrailTimeTableRow[] {
  return TRAIL_TIME_TABLE_COURSES.map((course) => ({
    ...course,
    kmEffort: getKmEffort(course.distanceKm, course.elevationGainM),
    times: REFERENCE_FLAT_PACES.map((level) => ({
      key: level.key,
      totalSeconds: estimateCourseTime({ ...course, elevationLossM: null }, level.flatPaceMinPerKm)?.totalSeconds ?? 0,
    })),
  }));
}
