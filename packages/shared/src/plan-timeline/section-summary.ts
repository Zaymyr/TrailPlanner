import {
  estimateEffortDurationSeconds,
  getElevationSlice,
  getSectionSegments,
  recomputeSectionFromSubSections,
} from './profile-utils';
import { buildElevationSpread } from './unknown-profile';
import type { ElevationPoint } from './profile-utils';
import type { PlanFormValues, PlanTarget, SectionSummary } from './types';

export function getBaseSpeedKph(values: Pick<PlanFormValues, 'paceType' | 'paceMinutes' | 'paceSeconds' | 'speedKph'>) {
  return values.paceType === 'pace'
    ? 60 / Math.max(values.paceMinutes + values.paceSeconds / 60, 0.01)
    : Math.max(values.speedKph, 0.1);
}

type BuildArgs = {
  values: PlanFormValues;
  elevationProfile: ElevationPoint[];
  baseSpeedKph: number;
  target: PlanTarget;
};

/**
 * Without an elevation profile (race without GPX) the summary keeps `profilePoints` empty and spreads the race
 * D+ and D- evenly: the durations stay realistic and no climb is drawn that nobody measured.
 */
export function buildPlanSectionSummary({
  values,
  elevationProfile,
  baseSpeedKph,
  target,
}: BuildArgs): SectionSummary | null {
  const sectionIndex = target === 'start' ? 0 : target;
  if (sectionIndex < 0 || sectionIndex >= values.aidStations.length - 1) return null;

  const hasProfile = elevationProfile.length > 1;
  const elevationSpread = hasProfile ? undefined : buildElevationSpread(values.raceDistanceKm, values.elevationGain);
  let elapsedCursorSeconds = 0;

  for (let currentSectionIndex = 0; currentSectionIndex < values.aidStations.length - 1; currentSectionIndex += 1) {
    const fromStation = values.aidStations[currentSectionIndex];
    const toStation = values.aidStations[currentSectionIndex + 1];
    if (!fromStation || !toStation) return null;

    const startKm = fromStation.distanceKm;
    const endKm = toStation.distanceKm;
    const distanceKm = Math.max(0, endKm - startKm);
    const pauseMinutes = Math.max(0, fromStation.pauseMinutes ?? 0);
    const storedSegments = values.sectionSegments?.[`section-${currentSectionIndex}`];
    const hasStoredSegments = Boolean(storedSegments?.length);
    const profilePoints = hasProfile ? getElevationSlice(elevationProfile, startKm, endKm) : [];
    const segments = getSectionSegments(values.sectionSegments, currentSectionIndex, distanceKm);
    const recomputed = recomputeSectionFromSubSections({
      segments,
      startDistanceKm: startKm,
      startElapsedSeconds: elapsedCursorSeconds,
      elevationProfile: profilePoints,
      elevationSpread,
      paceModel: {
        secondsPerKm: 3600 / baseSpeedKph,
        estimateSeconds: ({ distKm, dPlus, dMinus, elapsedBeforeSeconds }) =>
          estimateEffortDurationSeconds(3600 / baseSpeedKph, {
            distKm,
            dPlus,
            dMinus,
            elapsedBeforeSeconds,
            fatigueLevel: values.fatigueLevel,
          }),
      },
    });
    const durationMin = recomputed.totals.etaSeconds / 60 + pauseMinutes;

    if (currentSectionIndex === sectionIndex) {
      return {
        sectionIndex: currentSectionIndex,
        startKm,
        endKm,
        distanceKm,
        durationMin,
        targetCarbsG: values.targetIntakePerHour * (durationMin / 60),
        targetSodiumMg: values.sodiumIntakePerHour * (durationMin / 60),
        targetWaterMl: values.waterIntakePerHour * (durationMin / 60),
        profilePoints,
        segments,
        segmentStats: recomputed.segmentStats,
        hasStoredSegments,
      };
    }

    elapsedCursorSeconds += recomputed.totals.etaSeconds + pauseMinutes * 60;
  }

  return null;
}
