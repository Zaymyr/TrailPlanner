import { parseCatalogDate } from './catalogVisibility';

export const UPCOMING_RACE_WINDOW_DAYS = 7;

export type UpcomingRaceCandidate = {
  source: 'favorite';
  name: string;
  /** Race day: a date-only or ISO string, or an already resolved Date. */
  date: string | Date | null | undefined;
  eventId?: string;
  raceId?: string;
};

export type UpcomingRace = {
  candidate: UpcomingRaceCandidate;
  /** 0 = today, 1 = tomorrow, up to UPCOMING_RACE_WINDOW_DAYS. */
  daysUntil: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function toLocalDay(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (typeof value === 'string') return parseCatalogDate(value);
  if (Number.isNaN(value.getTime())) return null;
  const day = new Date(value);
  day.setHours(0, 0, 0, 0);
  return day;
}

/**
 * The race the runner should be reminded of: the nearest favorite race happening
 * between today and today + 7 days (local calendar days). Only favorites count: a
 * race that was merely viewed (the demo, a browsed event) never makes the banner.
 */
export function findUpcomingRace(
  favorites: UpcomingRaceCandidate[],
  today: Date = new Date(),
): UpcomingRace | null {
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);

  let best: UpcomingRace | null = null;
  for (const candidate of favorites) {
    const day = toLocalDay(candidate.date);
    if (!day) continue;
    // Round: a DST change makes a local day 23 or 25 hours long.
    const daysUntil = Math.round((day.getTime() - start.getTime()) / DAY_MS);
    if (daysUntil < 0 || daysUntil > UPCOMING_RACE_WINDOW_DAYS) continue;
    if (!best || daysUntil < best.daysUntil) best = { candidate, daysUntil };
  }
  return best;
}
