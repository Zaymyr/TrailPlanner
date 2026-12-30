import { describe, expect, it } from 'vitest';

import type { PlanRow } from '../components/plans/types';
import { DEMO_EVENT_ID } from './demoRace';
import {
  buildSeason,
  countDaysUntil,
  estimateSeasonMinutes,
  parseSeasonAnswer,
  getSeasonFormatName,
  resolveSeasonAction,
  resolveSeasonFlatPace,
  type SeasonEvent,
  type SeasonFormat,
  type SeasonInput,
  type SeasonRow,
} from './season';

const NOW = new Date(2026, 11, 29, 10);

function format(id: string, distance: number | null, date: string, extra: Partial<SeasonFormat> = {}): SeasonFormat {
  return {
    id, name: `${distance} km`, race_date: date, distance_km: distance, elevation_gain_m: distance ? distance * 34 : null,
    elevation_loss_m: null, is_live: true, racebook_is_live: false, racebook_preview_is_visible: true, ...extra,
  };
}
function event(id: string, races: SeasonFormat[], extra: Partial<SeasonEvent> = {}): SeasonEvent {
  return { id, name: `Event ${id}`, location: 'Gap', race_date: races[0]?.race_date ?? null, races, ...extra };
}
function row(id: string, race: SeasonFormat | null, eventId: string | null, extra: Partial<SeasonRow> = {}): SeasonRow {
  return {
    id, race_id: race?.id ?? null, status: 'interested', is_goal: false, race_name: race?.name ?? null,
    event_name: `Event ${eventId ?? id}`, race_date: race?.race_date ?? null, location: null, distance_km: null,
    elevation_gain_m: null, race_request_id: null, races: race ? { ...race, event_id: eventId } : null, ...extra,
  };
}
function plan(id: string, race: SeasonFormat, eventId: string): PlanRow {
  return {
    id, created_at: '', updated_at: `2026-12-0${id.length}`, name: id, race_id: race.id, elevation_profile: [],
    planner_values: { raceDistanceKm: race.distance_km!, elevationGain: race.elevation_gain_m!, paceType: 'pace', paceMinutes: 7, paceSeconds: 0, aidStations: [] },
    races: { name: race.name, race_date: race.race_date, race_events: { id: eventId, name: `Event ${eventId}` } },
  };
}
const season = (input: Partial<SeasonInput>) => buildSeason({
  plans: [], events: [], rows: [], favoriteEventIds: [], results: [], flatPaceMinPerKm: null, now: NOW, ...input,
});

describe('buildSeason', () => {
  const short = format('a12', 12, '2027-04-04');
  const long = format('a25', 25, '2027-04-04');
  const multi = event('a', [short, long]);

  it('asks for the distance of a favorite with several formats', () => {
    const [item] = season({ events: [multi], favoriteEventIds: ['a'], flatPaceMinPerKm: 6 }).upcoming;
    expect(item).toMatchObject({ raceId: null, status: 'interested', time: { kind: 'missing-distance' } });
    expect(item.formats.map(({ id }) => id)).toEqual(['a25', 'a12']);
    expect(resolveSeasonAction(item)).toBe('choose-distance');
  });

  it('keeps the registration of a race an admin linked, and asks for its distance', () => {
    const linked = row('r', null, null, { event_id: 'a', status: 'registered', is_goal: true, event_name: 'Typed', race_date: '2027-04-04', distance_km: 80 });
    const { upcoming } = season({ events: [multi], favoriteEventIds: ['a'], rows: [linked], flatPaceMinPerKm: 6 });
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0]).toMatchObject({
      title: 'Event a', eventId: 'a', status: 'registered', isGoal: true, goalLevel: 'main', isInCatalog: true, distanceKm: null, time: { kind: 'missing-distance' },
    });
    const [single] = season({ events: [event('a', [long])], rows: [linked], flatPaceMinPerKm: 6 }).upcoming;
    expect(single).toMatchObject({ raceId: 'a25', status: 'registered', distanceKm: 25, time: { kind: 'estimate' } });
  });

  it('leaves the demo race out, whose date is always today', () => {
    const today = format('demo', 21, '2026-12-29');
    const built = season({
      events: [event(DEMO_EVENT_ID, [today])], favoriteEventIds: [DEMO_EVENT_ID],
      rows: [row('r', today, DEMO_EVENT_ID)], plans: [plan('p', today, DEMO_EVENT_ID)],
    });
    expect(built).toEqual({ upcoming: [], lastPast: null, olderPast: [] });
  });

  it('takes the only format without asking', () => {
    const [item] = season({ events: [event('b', [long])], favoriteEventIds: ['b'], flatPaceMinPerKm: 6 }).upcoming;
    expect(item).toMatchObject({ raceId: 'a25', row: null, time: { kind: 'estimate' } });
    expect(resolveSeasonAction(item)).toBe('prepare');
  });

  it('asks for the pace once the distance is known, then shows one rounded time', () => {
    const input = { events: [multi], favoriteEventIds: ['a'], rows: [row('r', long, 'a')] };
    const [without] = season(input).upcoming;
    expect(without.time).toEqual({ kind: 'missing-pace' });
    expect(resolveSeasonAction(without)).toBe('estimate');
    expect(season({ ...input, flatPaceMinPerKm: 6 }).upcoming[0].time).toEqual({ kind: 'estimate', minutes: 220 });
  });

  it('keeps the time of a plan whatever the pace of the profile', () => {
    const plans = [plan('p', long, 'a')];
    const slow = season({ events: [multi], plans, flatPaceMinPerKm: 9 }).upcoming;
    const fast = season({ events: [multi], plans, flatPaceMinPerKm: 4 }).upcoming;
    expect(slow).toHaveLength(1);
    expect(slow[0].time.kind).toBe('plan');
    expect(slow[0].time).toEqual(fast[0].time);
    expect(slow[0].status).toBeNull();
  });

  it('merges the heart, the status and the plans of one event', () => {
    const result = season({
      events: [multi], favoriteEventIds: ['a'], rows: [row('r', long, 'a', { status: 'registered', is_goal: true })],
      plans: [plan('p', long, 'a'), plan('pp', short, 'a')],
    });
    expect(result.upcoming).toHaveLength(1);
    expect(result.upcoming[0]).toMatchObject({ status: 'registered', isGoal: true, plan: { id: 'p' } });
    expect(result.upcoming[0].otherPlans.map(({ id }) => id)).toEqual(['pp']);
  });

  it('shows one bib per format when two of them are planned, and loses no plan', () => {
    const third = format('a60', 60, '2027-04-04');
    const { upcoming } = season({
      events: [event('a', [short, long, third])],
      rows: [row('r1', short, 'a', { status: 'registered' }), row('r2', long, 'a')],
      plans: [plan('p', long, 'a'), plan('pp', third, 'a')],
    });
    expect(upcoming.map(({ raceId }) => raceId).sort()).toEqual(['a12', 'a25']);
    expect(upcoming.flatMap((item) => [item.plan, ...item.otherPlans]).filter(Boolean)).toHaveLength(2);
  });

  it('keeps last year and the next edition apart', () => {
    const lastYear = format('old', 25, '2026-04-05');
    const { upcoming, lastPast } = season({
      events: [event('a', [lastYear, long])], favoriteEventIds: ['a'], plans: [plan('p', lastYear, 'a')],
      results: [{ raceId: 'old', status: 'finished', finishMinutes: 185, stopMinutes: 0 }],
    });
    expect(lastPast).toMatchObject({ raceId: 'old', time: { kind: 'result', minutes: 185 } });
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].raceId).toBe('a25');
  });

  it('lists a race missing from the catalog like any other, without a plan button', () => {
    const [item] = season({
      flatPaceMinPerKm: 6,
      rows: [row('r', null, null, { event_name: 'Trail du village', race_date: '2027-05-01', distance_km: 20, elevation_gain_m: 900, status: 'registered' })],
    }).upcoming;
    expect(item).toMatchObject({ title: 'Trail du village', isInCatalog: false, status: 'registered', time: { kind: 'estimate', minutes: 190 } });
    expect(resolveSeasonAction(item)).toBeNull();
  });

  it('gives no time when the elevation is not published', () => {
    const [item] = season({ events: [event('b', [format('x', 25, '2027-04-04', { elevation_gain_m: 0 })])], favoriteEventIds: ['b'], flatPaceMinPerKm: 6 }).upcoming;
    expect(item.time).toEqual({ kind: 'unknown' });
  });

  it('orders the races by date, undated ones last, and splits the past', () => {
    const old = (id: string, date: string) => event(id, [format(`f${id}`, 20, date)]);
    const result = season({
      events: [old('late', '2027-09-25'), old('soon', '2027-01-10'), old('none', ''), old('p1', '2026-10-11'), old('p2', '2026-06-01'), old('today', '2026-12-29')]
        .map((item) => (item.id === 'none' ? { ...item, race_date: null, races: [{ ...item.races![0], race_date: null }] } : item)),
      favoriteEventIds: ['late', 'soon', 'none', 'p1', 'p2', 'today'],
    });
    expect(result.upcoming.map(({ eventId }) => eventId)).toEqual(['today', 'soon', 'late', 'none']);
    expect(result.lastPast?.eventId).toBe('p1');
    expect(result.olderPast.map(({ eventId }) => eventId)).toEqual(['p2']);
  });
});

describe('season helpers', () => {
  it('uses the pace first, then a rating', () => {
    expect(resolveSeasonFlatPace({ comfortable_flat_pace_min_per_km: '5.5', utmb_index: 500 })).toBe(5.5);
    expect(resolveSeasonFlatPace({ comfortable_flat_pace_min_per_km: null, utmb_index: 500 })).toBeCloseTo(6.4);
    expect(resolveSeasonFlatPace(null)).toBeNull();
  });
  it('rounds an estimate to five minutes', () => {
    expect(estimateSeasonMinutes({ distanceKm: 25, elevationGainM: 850 }, 6)).toBe(220);
    expect(estimateSeasonMinutes({ distanceKm: 25, elevationGainM: null }, 6)).toBeNull();
  });
  it('names a format only when it says more than its distance', () => {
    expect(getSeasonFormatName('25 km', 'Trail des Reculées')).toBeNull();
    expect(getSeasonFormatName('Trail des Reculées', 'Trail des Reculées')).toBeNull();
    expect(getSeasonFormatName('La Traversée', 'Trail des Reculées')).toBe('La Traversée');
  });
  it('counts whole days', () => {
    expect(countDaysUntil('2026-12-29', NOW)).toBe(0);
    expect(countDaysUntil('2027-04-04', NOW)).toBe(96);
    expect(countDaysUntil(null, NOW)).toBeNull();
  });

  it('reads the three kinds of answers as one pace', () => {
    const fields = {
      paceMinutes: '6', paceSeconds: '', ratingSource: 'itra' as const, utmb: '', itra: '500',
      distance: '20', elevation: '900', hours: '3', minutes: '12',
    };
    expect(parseSeasonAnswer('pace', fields)).toEqual({ flatPaceMinPerKm: 6, source: 'pace' });
    expect(parseSeasonAnswer('pace', { ...fields, paceSeconds: '75' })).toBeNull();
    expect(parseSeasonAnswer('pace', { ...fields, paceMinutes: '2' })).toBeNull();
    expect(parseSeasonAnswer('rating', fields)).toEqual({ flatPaceMinPerKm: 6.4, source: 'itra', rating: { source: 'itra', value: 500 } });
    expect(parseSeasonAnswer('rating', { ...fields, itra: '20' })).toBeNull();
    const past = parseSeasonAnswer('race', { ...fields, distance: '20,0' });
    expect(past?.source).toBe('past_race');
    // The race used as a reference must give back its own time.
    expect(estimateSeasonMinutes({ distanceKm: 20, elevationGainM: 900 }, past!.flatPaceMinPerKm)).toBe(190);
    expect(parseSeasonAnswer('race', { ...fields, hours: '0', minutes: '20' })).toBeNull();
  });
});

describe('planned races and hearts', () => {
  const race = format('a25', 25, '2027-04-04');
  it('drops the favorite tape of a planned race whose heart is gone, not a declared registration', () => {
    const base = { events: [event('a', [race])], plans: [plan('p', race, 'a')] };
    expect(season({ ...base, rows: [row('r', race, 'a')] }).upcoming[0].status).toBeNull();
    expect(season({ ...base, rows: [row('r', race, 'a', { status: 'to_register' })] }).upcoming[0].status).toBe('to_register');
  });
  it('gives no solo time to a relay', () => {
    const [item] = season({
      events: [event('a', [{ ...race, participation_mode: 'relay' }])], favoriteEventIds: ['a'], flatPaceMinPerKm: 6,
    }).upcoming;
    expect(item.time).toEqual({ kind: 'unknown' });
    expect(resolveSeasonAction(item)).toBe('prepare');
  });

  it('reads the three goal levels, and a list cached before they existed', () => {
    const first = format('s', 12, '2027-05-01');
    const second = format('l', 42, '2027-06-01');
    const third = format('o', 20, '2027-07-01');
    const cached = row('r3', third, 'c');
    delete cached.is_secondary_goal;
    const result = season({
      events: [event('a', [first]), event('b', [second]), event('c', [third])],
      rows: [row('r1', first, 'a', { is_secondary_goal: true }), row('r2', second, 'b', { is_goal: true }), cached],
    });
    expect(result.upcoming.map((item) => item.goalLevel)).toEqual(['secondary', 'main', 'training']);
  });
});
