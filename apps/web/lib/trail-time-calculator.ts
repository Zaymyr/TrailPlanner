/**
 * Public trail time calculator (`/calculateur-temps-trail`): input parsing and the
 * figures shown around the estimate. The estimate itself always comes from
 * `estimateCourseTime`, the engine of the course pages and the planner.
 */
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

export const TRAIL_TIME_CALCULATOR_PATH = "/calculateur-temps-trail";

export const TRAIL_DISTANCE_MIN_KM = 1;
export const TRAIL_DISTANCE_MAX_KM = 400;
export const TRAIL_GAIN_MAX_M = 30_000;

export const TRAIL_TIME_PRESETS = [
  { id: "short", label: "20 km", detail: "1 000 m D+", distanceKm: 20, elevationGainM: 1000 },
  { id: "medium", label: "30 km", detail: "1 500 m D+", distanceKm: 30, elevationGainM: 1500 },
  { id: "long", label: "50 km", detail: "2 500 m D+", distanceKm: 50, elevationGainM: 2500 },
  { id: "ultra", label: "80 km", detail: "4 500 m D+", distanceKm: 80, elevationGainM: 4500 },
] as const;

export type TrailTimePresetId = (typeof TRAIL_TIME_PRESETS)[number]["id"];

const parseDecimal = (value: string) => {
  const normalized = value.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d+(\.\d*)?$/.test(normalized)) return null;
  return Number(normalized);
};

/** Distance typed by the runner (« 42,2 » or « 42.2 »), or null outside 1–400 km. */
export function parseTrailDistanceKm(value: string): number | null {
  const km = parseDecimal(value);
  return km !== null && km >= TRAIL_DISTANCE_MIN_KM && km <= TRAIL_DISTANCE_MAX_KM ? km : null;
}

/** D+ typed by the runner (« 2 500 »), or null above 30 000 m. An empty field is not read as 0. */
export function parseTrailGainM(value: string): number | null {
  const meters = parseDecimal(value);
  return meters !== null && meters <= TRAIL_GAIN_MAX_M ? Math.round(meters) : null;
}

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

/** Common km-effort: 100 m of D+ count as 1 km. The engine also counts the descent (300 m of D- = 1 km). */
export function getKmEffort(distanceKm: number, elevationGainM: number): number {
  return distanceKm + elevationGainM / 100;
}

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
