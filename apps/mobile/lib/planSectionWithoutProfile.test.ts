import { describe, expect, it } from 'vitest';

import { DEFAULT_PLAN_VALUES } from '../components/plan-form/contracts';
import { buildInitialPlanValues } from '../components/plan-form/helpers';
import { buildPlanSectionSummary, getBaseSpeedKph } from '../components/plan-form/section-summary';

const buildSummaries = (raceDistanceKm: number, elevationGain: number) => {
  const values = buildInitialPlanValues({
    ...DEFAULT_PLAN_VALUES,
    raceDistanceKm,
    elevationGain,
    aidStations: [{ name: 'Ravito', distanceKm: raceDistanceKm / 4, waterRefill: true }],
  });
  return (['start', 1] as const).map((target) => {
    const summary = buildPlanSectionSummary({ values, elevationProfile: [], baseSpeedKph: getBaseSpeedKph(values), target });
    if (!summary) throw new Error('missing section');
    return summary;
  });
};
const sum = (summaries: ReturnType<typeof buildSummaries>, key: 'dPlus' | 'dMinus') =>
  summaries.flatMap((summary) => summary.segmentStats).reduce((total, stat) => total + stat[key], 0);

describe('plan of a race without GPX', () => {
  it('spreads the climb and the descent over the sections, without drawing a profile', () => {
    const summaries = buildSummaries(40, 2000);

    expect(summaries.map((summary) => summary.profilePoints)).toEqual([[], []]);
    expect(summaries.map((summary) => summary.segmentStats[0]?.dPlus)).toEqual([500, 1500]);
    expect(sum(summaries, 'dMinus')).toBe(2000);
    // 40 km + 2000/100 + 2000/300 = 66.7 flat km at 6:00/km, plus a little fatigue.
    const totalMinutes = summaries.reduce((total, summary) => total + summary.durationMin, 0);
    expect(totalMinutes).toBeGreaterThanOrEqual(400);
    expect(totalMinutes).toBeLessThan(410);
  });

  it('keeps an uphill-only race without descent', () => {
    expect(sum(buildSummaries(4, 1000), 'dMinus')).toBe(0);
  });
});
