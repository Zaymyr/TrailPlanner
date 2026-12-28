import { describe, expect, it } from 'vitest';

import type { PlanRow } from '../components/plans/types';
import { buildPlanSummary, buildStoredRacePlanFromRow, type PlanSummaryRow } from './planSummary';
import {
  closestStopChoice,
  compareRaceResult,
  computePlanTimes,
  formatFlatPace,
  hasRecentRace,
  parseFinishTime,
  pickRaceForResult,
  readFlatPaceParam,
  solvePlanFlatPace,
} from './raceResult';
import {
  buildTimeRange,
  estimateRaceMovingMinutes,
  isPaceChangeMeaningful,
  rankNearbyRaces,
  solveFlatPace,
  type NearbyRaceCandidate,
} from './raceResultShared';

function buildPlan(overrides: Partial<PlanRow> = {}, plannerValues: Record<string, unknown> = {}): PlanRow {
  return {
    id: 'plan-1',
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-11-01T00:00:00Z',
    name: 'La Balade de Dumnorix',
    race_id: 'race-1',
    planner_values: {
      raceDistanceKm: 62.94,
      elevationGain: 2159,
      paceType: 'pace',
      paceMinutes: 6,
      paceSeconds: 0,
      aidStations: [
        { name: 'Ravito 1', distanceKm: 20, pauseMinutes: 5 },
        { name: 'Ravito 2', distanceKm: 42, pauseMinutes: 10 },
      ],
      ...plannerValues,
    } as unknown as PlanRow['planner_values'],
    elevation_profile: [],
    races: {
      name: 'La Balade de Dumnorix',
      race_date: '2026-11-14',
      race_events: { id: 'event-1', name: 'Bibracte' },
    },
    ...overrides,
  };
}

describe('plan times', () => {
  it('matches the duration shown by the plan recap, stops included', () => {
    for (const plan of [
      buildPlan(),
      buildPlan({}, { sectionSegments: { 'section-0': [{ segmentKm: 20, paceAdjustmentMinutesPerKm: 1 }] } }),
      buildPlan({}, { paceType: 'speed', speedKph: 9 }),
      buildPlan({
        elevation_profile: Array.from({ length: 64 }, (_, km) => ({ distanceKm: km, elevationM: 400 + 90 * (km % 7) })),
      }),
    ]) {
      const summary = buildPlanSummary(buildStoredRacePlanFromRow(plan as PlanSummaryRow), {});
      expect(computePlanTimes(plan).totalMinutes).toBeCloseTo(summary.totalDurationMin, 5);
      expect(computePlanTimes(plan).stopMinutes).toBe(15);
    }
  });
});

describe('corrected pace', () => {
  it('gives back the pace of the plan when the race went as planned', () => {
    const plan = buildPlan();
    const { movingMinutes } = computePlanTimes(plan);
    expect(solvePlanFlatPace(plan, movingMinutes)).toEqual({ kind: 'solved', paceMinPerKm: 6 });
  });

  it('is slower when the race took longer, and closes the loop with the plan engine', () => {
    const plan = buildPlan();
    const result = compareRaceResult(plan, 620, 20);
    expect(result.gapMinutes).toBeGreaterThan(0);
    expect(result.realPaceMinPerKm!).toBeGreaterThan(6);
    const replay = computePlanTimes(plan, { paceMinPerKm: result.realPaceMinPerKm!, ignoreAdjustments: true });
    expect(Math.abs(replay.movingMinutes - 600)).toBeLessThan(2);
  });

  it('turns section adjustments into a pace usable on another race', () => {
    const plan = buildPlan({}, {
      sectionSegments: { 'section-0': [{ segmentKm: 20, paceAdjustmentMinutesPerKm: 1 }] },
    });
    const planned = computePlanTimes(plan);
    const result = compareRaceResult(plan, Math.round(planned.totalMinutes), planned.stopMinutes);
    expect(result.gapMinutes).toBe(0);
    expect(result.realPaceMinPerKm!).toBeGreaterThan(6);
  });

  it('refuses paces out of range', () => {
    expect(solveFlatPace(10, (pace) => pace * 10)).toEqual({ kind: 'too-fast' });
    expect(solveFlatPace(1000, (pace) => pace * 10)).toEqual({ kind: 'too-slow' });
    expect(isPaceChangeMeaningful(6, 6 + 4 / 60)).toBe(false);
    expect(isPaceChangeMeaningful(6, 6 + 5 / 60)).toBe(true);
    expect(solveFlatPace(Number.NaN, (pace) => pace * 10)).toEqual({ kind: 'too-fast' });
  });
});

describe('finish time typed by the runner', () => {
  const plan = buildPlan();
  const parse = (hours: string, minutes: string, stopMinutes = 20) =>
    parseFinishTime(plan, { hours, minutes, stopMinutes });

  it('reads hours and minutes', () => {
    expect(parse('10', '05')).toEqual({ finishMinutes: 605 });
    expect(parse('10', '')).toEqual({ finishMinutes: 600 });
  });

  it('explains what is wrong', () => {
    expect(parse('', '')).toEqual({ error: 'missing' });
    expect(parse('10', '75')).toEqual({ error: 'invalid' });
    expect(parse('1o', '05')).toEqual({ error: 'invalid' });
    expect(parse('1', '00')).toEqual({ error: 'too-fast' });
    expect(parse('5', '30', 120)).toEqual({ error: 'stops' });
  });

  it('keeps a very slow time, without proposing a pace', () => {
    expect(parse('30', '00')).toEqual({ finishMinutes: 1800 });
    expect(compareRaceResult(plan, 1800, 60).realPaceMinPerKm).toBeNull();
  });

  it('starts from the stops of the plan', () => {
    expect(closestStopChoice(15)).toBe(10);
    expect(closestStopChoice(17)).toBe(20);
    expect(closestStopChoice(300)).toBe(120);
  });
});

describe('race asked about', () => {
  const now = new Date(2026, 10, 16, 10);

  it('asks from the day after the race, for three months', () => {
    const plan = buildPlan();
    expect(pickRaceForResult([plan], [], new Date(2026, 10, 14, 23))).toBeNull();
    expect(pickRaceForResult([plan], [], new Date(2026, 10, 15, 8))?.plan.id).toBe('plan-1');
    expect(pickRaceForResult([plan], [], new Date(2027, 1, 12, 8))?.plan.id).toBe('plan-1');
    expect(pickRaceForResult([plan], [], new Date(2027, 1, 14, 8))).toBeNull();
  });

  it('waits for the planned duration of a race lasting more than a day', () => {
    const ultra = buildPlan({}, { raceDistanceKm: 184.7, elevationGain: 6042, paceMinutes: 7 });
    expect(computePlanTimes(ultra).totalMinutes).toBeGreaterThan(24 * 60);
    expect(pickRaceForResult([ultra], [], new Date(2026, 10, 15, 8))).toBeNull();
    expect(pickRaceForResult([ultra], [], now)?.plan.id).toBe('plan-1');
  });

  it('keeps the latest race and skips the ones not run', () => {
    const older = buildPlan({
      id: 'plan-0',
      race_id: 'race-0',
      races: { name: 'Autre', race_date: '2026-10-04', race_events: { id: 'event-0', name: 'Autre' } },
    });
    const plans = [older, buildPlan()];
    expect(pickRaceForResult(plans, [], now)?.plan.id).toBe('plan-1');
    const dns = { raceId: 'race-1', status: 'dns' as const, finishMinutes: null, stopMinutes: null };
    expect(pickRaceForResult(plans, [dns], now)?.plan.id).toBe('plan-0');
    const dnf = { ...dns, status: 'dnf' as const };
    expect(pickRaceForResult(plans, [dnf], now)).toMatchObject({ plan: { id: 'plan-1' }, result: { status: 'dnf' } });
  });

  it('ignores plans without a race, a date or a distance, and the demonstration race', () => {
    const demo = buildPlan({
      races: {
        name: 'Trail TST',
        race_date: '2026-11-14',
        race_events: { id: '7a110000-0000-4000-8000-000000000001', name: 'Trail TST' },
      },
    });
    const plans = [
      demo,
      buildPlan({ race_id: null, races: null }),
      buildPlan({ races: { name: 'Sans date', race_date: null } }),
      buildPlan({}, { raceDistanceKm: 0 }),
    ];
    expect(pickRaceForResult(plans, [], now)).toBeNull();
  });
});

describe('nearby races', () => {
  const reference = { eventId: 'bibracte', distanceKm: 62.94, elevationGainM: 2159, latitude: 46.954, longitude: 4.019 };
  const candidate = (overrides: Partial<NearbyRaceCandidate>): NearbyRaceCandidate => ({
    raceId: 'race',
    eventId: 'event',
    raceDate: '2027-03-01',
    distanceKm: 55,
    elevationGainM: 1900,
    latitude: 47.1,
    longitude: 4.2,
    ...overrides,
  });

  it('keeps one format per event, never the same event, in date order', () => {
    const races = rankNearbyRaces(reference, [
      candidate({ raceId: 'same-event', eventId: 'bibracte' }),
      candidate({ raceId: 'a-long', eventId: 'a', raceDate: '2027-05-01' }),
      candidate({ raceId: 'a-short', eventId: 'a', raceDate: '2027-05-01', distanceKm: 30, elevationGainM: 1000 }),
      candidate({ raceId: 'b', eventId: 'b', raceDate: '2027-02-01' }),
      candidate({ raceId: 'c', eventId: 'c', raceDate: '2027-04-01' }),
      candidate({ raceId: 'far', eventId: 'far', latitude: 48.4 }),
    ]);
    expect(races.map((race) => race.raceId)).toEqual(['b', 'c', 'a-long']);
  });

  it('leaves out races too far, too long or too short', () => {
    expect(rankNearbyRaces(reference, [
      candidate({ eventId: 'reunion', latitude: -21.1, longitude: 55.5 }),
      candidate({ eventId: 'ultra', distanceKm: 184, elevationGainM: 6000 }),
      candidate({ eventId: 'ten', distanceKm: 10, elevationGainM: 200 }),
      candidate({ eventId: 'no-climb', elevationGainM: 0 }),
    ])).toEqual([]);
  });

  it('prefers a shorter race over an equally distant longer one', () => {
    const races = rankNearbyRaces(reference, [
      candidate({ raceId: 'longer', eventId: 'longer', distanceKm: 78, elevationGainM: 2700 }),
      candidate({ raceId: 'shorter', eventId: 'shorter', distanceKm: 50, elevationGainM: 1700 }),
    ], 1);
    expect(races.map((race) => race.raceId)).toEqual(['shorter']);
  });

  it('estimates a slower time at a slower pace and shows a range', () => {
    const course = { distanceKm: 30, elevationGainM: 1000, elevationLossM: 0 };
    const minutes = estimateRaceMovingMinutes(course, 6);
    expect(estimateRaceMovingMinutes({ ...course, elevationLossM: 1000 }, 6)).toBe(minutes);
    expect(estimateRaceMovingMinutes(course, 6.5)).toBeGreaterThan(minutes);
    expect(buildTimeRange(287)).toEqual({ lowMinutes: 260, highMinutes: 315 });
  });
});

describe('pace handed to plan creation', () => {
  it('accepts only a plausible pace', () => {
    expect(readFlatPaceParam('6.516666')).toBeCloseTo(6.5167, 3);
    for (const value of [undefined, '', '0', '2', '40', 'abc']) expect(readFlatPaceParam(value)).toBeNull();
    expect(formatFlatPace(6 + 31 / 60)).toBe('6:31');
    expect(formatFlatPace(5.9999)).toBe('6:00');
  });
});

describe('store review timing', () => {
  it('waits for the result during the two weeks after a race', () => {
    const now = new Date(2026, 10, 20, 10);
    const raced = (race_date: string | null) => [{ races: { race_date } }];
    expect(hasRecentRace(raced('2026-11-14'), now)).toBe(true);
    expect(hasRecentRace(raced('2026-11-20'), now)).toBe(true);
    expect(hasRecentRace(raced('2026-11-05'), now)).toBe(false);
    expect(hasRecentRace(raced('2026-12-01'), now)).toBe(false);
    expect(hasRecentRace([{ races: null }, ...raced(null)], now)).toBe(false);
  });
});
