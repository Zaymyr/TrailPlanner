/**
 * Courses without an elevation profile (no GPX): the only known figures are the distance and the D+.
 *
 * The climb and the descent are spread evenly over the distance, on the web planner, in the mobile plan
 * and in the public quick estimate alike, so the same race gives the same time everywhere. No profile is
 * ever invented: callers keep an empty profile and say that it is unknown.
 */

/**
 * From this climb rate (m of D+ per km) a course without a known D- is read as uphill only
 * (vertical kilometer, summit finish) instead of a loop.
 */
export const UPHILL_ONLY_GAIN_PER_KM = 120;

/**
 * Fatigue grows with the elapsed time, so an evenly spread leg is computed in steps of this length at most.
 * Without it a course with no known aid station would be one single leg, and its time would depend on the
 * number of stations published.
 */
export const FATIGUE_STEP_KM = 5;

export type ElevationSpread = { gainPerKm: number; lossPerKm: number };

type LegEffort = { distKm: number; dPlus: number; dMinus: number; elapsedBeforeSeconds?: number };

/** A trail that climbs also comes back down, except on uphill-only formats. */
export function resolveUnknownElevationLossM(elevationGainM: number, distanceKm: number): number {
  if (!(elevationGainM > 0) || !(distanceKm > 0)) return 0;
  return elevationGainM / distanceKm >= UPHILL_ONLY_GAIN_PER_KM ? 0 : elevationGainM;
}

/** D+ and D- per km of a course whose profile is unknown. */
export function buildElevationSpread(raceDistanceKm: number, elevationGainM: number): ElevationSpread {
  if (!Number.isFinite(raceDistanceKm) || raceDistanceKm <= 0) return { gainPerKm: 0, lossPerKm: 0 };
  const gainM = Number.isFinite(elevationGainM) ? Math.max(0, elevationGainM) : 0;
  return {
    gainPerKm: gainM / raceDistanceKm,
    lossPerKm: resolveUnknownElevationLossM(gainM, raceDistanceKm) / raceDistanceKm,
  };
}

/** Moving time of a leg whose climb and descent are even, fatigue included (see `FATIGUE_STEP_KM`). */
export function estimateEvenLegSeconds(leg: LegEffort, estimateSeconds: (step: LegEffort) => number): number {
  const stepCount = Math.max(1, Math.ceil(leg.distKm / FATIGUE_STEP_KM));
  const elapsedBeforeSeconds = leg.elapsedBeforeSeconds ?? 0;
  let seconds = 0;
  for (let step = 0; step < stepCount; step += 1) {
    seconds += estimateSeconds({
      distKm: leg.distKm / stepCount,
      dPlus: leg.dPlus / stepCount,
      dMinus: leg.dMinus / stepCount,
      elapsedBeforeSeconds: elapsedBeforeSeconds + seconds,
    });
  }
  return seconds;
}
