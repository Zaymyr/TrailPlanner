/**
 * After the race: from the runner's real time to a corrected flat pace, then to an estimated time on other races.
 * Pure TypeScript, same pace engine as the plans (see docs/03-business-rules/race-results.md).
 */
import { calculateDistanceKm } from './geo-distance';
import { equivalentFlatDistanceKm, estimateEffortDurationSeconds } from './plan-timeline/profile-utils';
import { estimateEvenLegSeconds, resolveUnknownElevationLossM } from './plan-timeline/unknown-profile';

export type RaceResultStatus = 'finished' | 'dnf' | 'dns';

/** Flat paces the solver accepts, in minutes per km. Outside, the typed time does not fit the course. */
export const MIN_FLAT_PACE_MIN_PER_KM = 3;
export const MAX_FLAT_PACE_MIN_PER_KM = 15;
/** Below this gap the two paces are considered equal and no change is proposed. */
export const MIN_PACE_CHANGE_SECONDS = 5;
/** One race says little about the next one: every projected time is shown as a range. */
export const PROJECTION_MARGIN = 0.1;
export const MAX_NEARBY_DISTANCE_KM = 250;
export const NEARBY_RACE_COUNT = 3;

/**
 * Approximate comfortable flat pace from a UTMB or ITRA index. Both are performance ratios (1000 ≈ best elite
 * level), so the pace scales inversely. The 3.2 min/km reference is calibrated so an index around 950 lands near
 * elite finishing times on long mountain ultras with this effort model.
 */
export const RATING_REFERENCE_PACE_MIN_PER_KM = 3.2;
export const RATING_MIN = 150;
export const RATING_MAX = 1000;

const SOLVER_STEPS = 18;
/** Compared with the race just run: a much shorter or longer race cannot be predicted from it. */
const MIN_EFFORT_RATIO = 0.4;
const MAX_EFFORT_RATIO = 1.6;

export type FlatPaceSolution =
  | { kind: 'solved'; paceMinPerKm: number }
  | { kind: 'too-fast' }
  | { kind: 'too-slow' };

/**
 * Flat pace that makes `movingMinutesAtPace` return the real moving time. The time grows with the pace, so a
 * bisection is enough. The result is rounded to a whole second per km, as the app displays it.
 */
export function solveFlatPace(
  movingMinutes: number,
  movingMinutesAtPace: (paceMinPerKm: number) => number,
): FlatPaceSolution {
  let low = MIN_FLAT_PACE_MIN_PER_KM;
  let high = MAX_FLAT_PACE_MIN_PER_KM;
  if (!Number.isFinite(movingMinutes) || movingMinutes < movingMinutesAtPace(low)) return { kind: 'too-fast' };
  if (movingMinutes > movingMinutesAtPace(high)) return { kind: 'too-slow' };

  for (let step = 0; step < SOLVER_STEPS; step += 1) {
    const middle = (low + high) / 2;
    if (movingMinutesAtPace(middle) < movingMinutes) low = middle;
    else high = middle;
  }
  return { kind: 'solved', paceMinPerKm: Math.round(((low + high) / 2) * 60) / 60 };
}

export function flatPaceFromRating(rating: number): number | null {
  if (!Number.isFinite(rating) || rating <= 0) return null;
  const index = Math.min(RATING_MAX, Math.max(RATING_MIN, rating));
  const pace = (RATING_REFERENCE_PACE_MIN_PER_KM * 1000) / index;
  return Math.min(MAX_FLAT_PACE_MIN_PER_KM, Math.max(MIN_FLAT_PACE_MIN_PER_KM, pace));
}

export function isPaceChangeMeaningful(currentMinPerKm: number, nextMinPerKm: number): boolean {
  return Math.abs(Math.round(currentMinPerKm * 60) - Math.round(nextMinPerKm * 60)) >= MIN_PACE_CHANGE_SECONDS;
}

export type RaceCourseFigures = {
  distanceKm: number;
  elevationGainM: number;
  /** `null` or 0 = unknown. */
  elevationLossM?: number | null;
};

/** Moving time (stops excluded) on a course known by its distance and its elevation only. */
export function estimateRaceMovingMinutes(course: RaceCourseFigures, paceMinPerKm: number): number {
  const knownLossM = course.elevationLossM ?? 0;
  const lossM = knownLossM > 0 ? knownLossM : resolveUnknownElevationLossM(course.elevationGainM, course.distanceKm);
  const seconds = estimateEvenLegSeconds(
    { distKm: course.distanceKm, dPlus: course.elevationGainM, dMinus: lossM },
    ({ distKm, dPlus, dMinus, elapsedBeforeSeconds }) =>
      estimateEffortDurationSeconds(paceMinPerKm * 60, { distKm, dPlus, dMinus, elapsedBeforeSeconds }),
  );
  return seconds / 60;
}

/** Range shown to the runner, rounded to five minutes. */
export function buildTimeRange(minutes: number): { lowMinutes: number; highMinutes: number } {
  const toFive = (value: number) => Math.max(5, Math.round(value / 5) * 5);
  return {
    lowMinutes: toFive(minutes * (1 - PROJECTION_MARGIN)),
    highMinutes: toFive(minutes * (1 + PROJECTION_MARGIN)),
  };
}

export type NearbyRaceCandidate = RaceCourseFigures & {
  raceId: string;
  eventId: string;
  raceDate: string;
  latitude: number;
  longitude: number;
};

export type NearbyRaceReference = {
  eventId: string;
  distanceKm: number;
  elevationGainM: number;
  latitude: number;
  longitude: number;
};

export type RankedNearbyRace<T extends NearbyRaceCandidate> = T & { awayKm: number };

/**
 * Upcoming races close to the one just run, by place and by effort. One format per event, never the same event.
 * A longer race weighs more than a shorter one, because a short race predicts a long one badly.
 */
export function rankNearbyRaces<T extends NearbyRaceCandidate>(
  reference: NearbyRaceReference,
  candidates: readonly T[],
  count = NEARBY_RACE_COUNT,
): RankedNearbyRace<T>[] {
  const referenceEffort = equivalentFlatDistanceKm(reference.distanceKm, reference.elevationGainM);
  if (referenceEffort <= 0) return [];

  const ranked = candidates.flatMap((candidate) => {
    if (candidate.eventId === reference.eventId) return [];
    if (!(candidate.distanceKm > 0) || !(candidate.elevationGainM > 0)) return [];
    const awayKm = calculateDistanceKm(
      reference.latitude,
      reference.longitude,
      candidate.latitude,
      candidate.longitude,
    );
    if (!(awayKm <= MAX_NEARBY_DISTANCE_KM)) return [];
    const ratio = equivalentFlatDistanceKm(candidate.distanceKm, candidate.elevationGainM) / referenceEffort;
    if (ratio < MIN_EFFORT_RATIO || ratio > MAX_EFFORT_RATIO) return [];

    const effortGap = ratio > 1 ? 1.5 * Math.log(ratio) : -Math.log(ratio);
    return [{ race: { ...candidate, awayKm }, score: awayKm / 100 + effortGap }];
  });

  ranked.sort(
    (left, right) =>
      left.score - right.score ||
      left.race.raceDate.localeCompare(right.race.raceDate) ||
      left.race.raceId.localeCompare(right.race.raceId),
  );

  const seenEvents = new Set<string>();
  const selected: RankedNearbyRace<T>[] = [];
  for (const { race } of ranked) {
    if (seenEvents.has(race.eventId)) continue;
    seenEvents.add(race.eventId);
    selected.push(race);
    if (selected.length === count) break;
  }
  return selected.sort((left, right) => left.raceDate.localeCompare(right.raceDate));
}
