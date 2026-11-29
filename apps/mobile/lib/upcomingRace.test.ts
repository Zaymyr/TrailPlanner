import { describe, expect, it } from 'vitest';

import { findUpcomingRace, type UpcomingRaceCandidate } from './upcomingRace';

const TODAY = new Date(2026, 10, 29, 15, 30);
const favorite = (name: string, date: UpcomingRaceCandidate['date'], extra: Partial<UpcomingRaceCandidate> = {}): UpcomingRaceCandidate => ({
  source: 'favorite',
  name,
  date,
  ...extra,
});
const recent = (name: string, date: UpcomingRaceCandidate['date'], extra: Partial<UpcomingRaceCandidate> = {}): UpcomingRaceCandidate => ({
  source: 'recent',
  name,
  date,
  ...extra,
});

describe('findUpcomingRace', () => {
  it('returns null without candidates or when nothing is within a week', () => {
    expect(findUpcomingRace([], [], TODAY)).toBeNull();
    expect(findUpcomingRace([favorite('far', '2026-12-07')], [recent('past', '2026-11-28')], TODAY)).toBeNull();
  });

  it('counts today as 0 and includes day 7', () => {
    expect(findUpcomingRace([favorite('today', '2026-11-29')], [], TODAY)?.daysUntil).toBe(0);
    expect(findUpcomingRace([favorite('tomorrow', '2026-11-30')], [], TODAY)?.daysUntil).toBe(1);
    expect(findUpcomingRace([favorite('edge', '2026-12-06')], [], TODAY)?.daysUntil).toBe(7);
  });

  it('ignores yesterday and undated candidates', () => {
    expect(findUpcomingRace([favorite('yesterday', '2026-11-28'), favorite('none', null)], [], TODAY)).toBeNull();
  });

  it('picks the nearest race across favorites and recents', () => {
    const result = findUpcomingRace(
      [favorite('later fav', '2026-12-03')],
      [recent('sooner recent', '2026-12-01', { raceId: 'race-1' })],
      TODAY,
    );
    expect(result?.candidate.name).toBe('sooner recent');
    expect(result?.candidate.raceId).toBe('race-1');
    expect(result?.daysUntil).toBe(2);
  });

  it('prefers a favorite over a recent one on the same day', () => {
    const result = findUpcomingRace([favorite('fav', '2026-12-01')], [recent('rec', '2026-12-01')], TODAY);
    expect(result?.candidate.source).toBe('favorite');
  });

  it('accepts a resolved Date and ignores the time of day', () => {
    expect(findUpcomingRace([favorite('d', new Date(2026, 10, 29, 23, 59))], [], new Date(2026, 10, 29, 0, 1))?.daysUntil).toBe(0);
  });

  it('survives a daylight saving change inside the window', () => {
    // Europe/Paris clocks go back on 2026-10-25: the day count must stay whole.
    expect(findUpcomingRace([favorite('dst', '2026-10-27')], [], new Date(2026, 9, 24, 10))?.daysUntil).toBe(3);
  });
});
