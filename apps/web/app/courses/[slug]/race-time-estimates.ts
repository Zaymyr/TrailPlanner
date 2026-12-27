import {
  REFERENCE_FLAT_PACES,
  estimateCourseTime,
  flatPaceFromUtmbIndex,
  formatDurationHm,
} from "../../(planner)/race-planner/utils/quick-estimate";
import { toQuickEstimateCourse, type EstimatedRace } from "../../../lib/race-estimate-course";

export type ReferenceEstimate = {
  key: string;
  label: string;
  flatPaceMinPerKm: number;
  totalSeconds: number;
};

export type UtmbIndexEstimate = { utmbIndex: number; totalSeconds: number };

/** From a first index to a very strong amateur. */
const REFERENCE_UTMB_INDEXES = [300, 350, 400, 450, 500, 600, 700, 800] as const;

/** Null without a known distance and D+, so the page never invents a duration from missing facts. */
function toEstimateCourse(race: EstimatedRace) {
  if (race.distanceKm === null || race.distanceKm <= 0 || race.elevationGainM === null) return null;
  return toQuickEstimateCourse(race);
}

/** Reference finishing times for three runner levels, computed with the same effort model as the planner. */
export function buildReferenceEstimates(race: EstimatedRace): ReferenceEstimate[] {
  const course = toEstimateCourse(race);
  if (!course) return [];
  return REFERENCE_FLAT_PACES.flatMap((level) => {
    const result = estimateCourseTime(course, level.flatPaceMinPerKm);
    return result ? [{ key: level.key, label: level.label, flatPaceMinPerKm: level.flatPaceMinPerKm, totalSeconds: result.totalSeconds }] : [];
  });
}

/** Finishing times by UTMB Index, through the same approximate flat pace as the trail time calculator. */
export function buildUtmbIndexEstimates(race: EstimatedRace): UtmbIndexEstimate[] {
  const course = toEstimateCourse(race);
  if (!course) return [];
  return REFERENCE_UTMB_INDEXES.flatMap((utmbIndex) => {
    const flatPace = flatPaceFromUtmbIndex(utmbIndex);
    const result = flatPace === null ? null : estimateCourseTime(course, flatPace);
    return result ? [{ utmbIndex, totalSeconds: result.totalSeconds }] : [];
  });
}

export function formatReferenceRange(estimates: ReferenceEstimate[]) {
  if (estimates.length < 2) return null;
  const sorted = [...estimates].sort((a, b) => a.totalSeconds - b.totalSeconds);
  return `${formatDurationHm(sorted[0].totalSeconds)} à ${formatDurationHm(sorted[sorted.length - 1].totalSeconds)}`;
}
