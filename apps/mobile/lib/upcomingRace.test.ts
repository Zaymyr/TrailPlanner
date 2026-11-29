import { describe, expect, it } from 'vitest';

import { findUpcomingRace, type UpcomingRaceCandidate } from './upcomingRace';

const TODAY = new Date(2026, 10, 29, 15, 30);
const favorite = (name: string, date: UpcomingRaceCandidate['date'], extra: Partial<UpcomingRaceCandidate> = {}): UpcomingRaceCandidate => ({
  source: 'favorite',
  name,
  date,
  ...extra,
});

describe('findUpcomingRace', () => {
  it('returns null without favorites or when nothing is within a week', () => {
    expect(findUpcomingRace([], TODAY)).toBeNull();
    expect(findUpcomingRace([favorite('far', '2026-12-07'), favorite('past', '2026-11-28')], TODAY)).toBeNull();
  });

  it('counts today as 0 and includes day 7', () => {
    expect(findUpcomingRace([favorite('today', '2026-11-29')], TODAY)?.daysUntil).toBe(0);
    expect(findUpcomingRace([favorite('tomorrow', '2026-11-30')], TODAY)?.daysUntil).toBe(1);
    expect(findUpcomingRace([favorite('edge', '2026-12-06')], TODAY)?.daysUntil).toBe(7);
  });

  it('ignores yesterday and undated favorites', () => {
    expect(findUpcomingRace([favorite('yesterday', '2026-11-28'), favorite('none', null)], TODAY)).toBeNull();
  });

  it('picks the nearest favorite', () => {
    const result = findUpcomingRace(
      [favorite('later', '2026-12-03'), favorite('sooner', '2026-12-01', { eventId: 'ev-1' })],
      TODAY,
    );
    expect(result?.candidate.name).toBe('sooner');
    expect(result?.candidate.eventId).toBe('ev-1');
    expect(result?.daysUntil).toBe(2);
  });

  it('accepts a resolved Date and ignores the time of day', () => {
    expect(findUpcomingRace([favorite('d', new Date(2026, 10, 29, 23, 59))], new Date(2026, 10, 29, 0, 1))?.daysUntil).toBe(0);
  });

  it('survives a daylight saving change inside the window', () => {
    // Europe/Paris clocks go back on 2026-10-25: the day count must stay whole.
    expect(findUpcomingRace([favorite('dst', '2026-10-27')], new Date(2026, 9, 24, 10))?.daysUntil).toBe(3);
  });
});
