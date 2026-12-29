import { getCatalogEventNextStartDate, parseCatalogDate } from './catalogVisibility';
import type { TrailProfilePoint } from './trailSignature';

type GroupableEvent = {
  race_date: string | null;
  races?: { race_date?: string | null }[] | null;
};

export type CatalogMonthGroup<TEvent> = {
  /** `YYYY-MM`, or `undated`. */
  key: string;
  /** "Décembre 2026"; null for events without a date. */
  label: string | null;
  events: TEvent[];
};

function localeTag(locale: 'fr' | 'en') {
  return locale === 'fr' ? 'fr-FR' : 'en-US';
}

/** "décembre 2026" -> "Décembre 2026", in the app locale. */
export function formatCatalogMonthLabel(date: Date, locale: 'fr' | 'en') {
  const label = new Intl.DateTimeFormat(localeTag(locale), { month: 'long', year: 'numeric' }).format(date);
  return label.charAt(0).toLocaleUpperCase(localeTag(locale)) + label.slice(1);
}

/**
 * Groups an already sorted event list into consecutive month sections, using the
 * same "next start" date as the sort so headers always follow the order shown.
 * Undated events share one headerless group.
 */
export function groupCatalogEventsByMonth<TEvent extends GroupableEvent>(
  events: TEvent[],
  locale: 'fr' | 'en',
  now = new Date(),
): CatalogMonthGroup<TEvent>[] {
  const groups: CatalogMonthGroup<TEvent>[] = [];

  for (const event of events) {
    const start = getCatalogEventNextStartDate(event, now);
    const key = start
      ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`
      : 'undated';
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.events.push(event);
      continue;
    }
    groups.push({ key, label: start ? formatCatalogMonthLabel(start, locale) : null, events: [event] });
  }

  return groups;
}

export type CatalogListRow<TEvent> =
  | { kind: 'month'; id: string; key: string; label: string }
  | { kind: 'event'; id: string; event: TEvent };

/** Flat FlatList rows: a header per labelled month, then its events. */
export function flattenCatalogGroups<TEvent extends { id: string }>(
  groups: CatalogMonthGroup<TEvent>[],
): CatalogListRow<TEvent>[] {
  return groups.flatMap((group, index) => [
    ...(group.label ? [{ kind: 'month' as const, id: `month:${group.key}:${index}`, key: group.key, label: group.label }] : []),
    ...group.events.map((event) => ({ kind: 'event' as const, id: event.id, event })),
  ]);
}

function hashSeed(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Decorative ridge derived from an event id: same id, same line, so every card
 * without a photo carries its own contour (see `TopoContourPattern`). It is not
 * a real course profile and never carries information.
 */
export function buildEventSeedProfile(seed: string, points = 12): TrailProfilePoint[] {
  let state = hashSeed(seed) || 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  let elevation = 300 + next() * 400;
  return Array.from({ length: Math.max(2, points) }, (_, index) => {
    elevation = Math.max(0, elevation + (next() - 0.45) * 380);
    return { distanceKm: index, elevationM: Math.round(elevation) };
  });
}

/**
 * True when a format label only repeats its distance ("30 km", "30K", "30"): the
 * catalog card hides it instead of printing "30 km · 30 km".
 */
export function isDistanceOnlyLabel(label: string, distanceKm: number): boolean {
  const match = /^(\d+(?:[.,]\d+)?)\s*(?:km|k)?$/i.exec(label.trim());
  if (!match) return false;
  return Math.abs(Number(match[1].replace(',', '.')) - distanceKm) < 1;
}

/** Race name without the event name it repeats; the full name when almost nothing is left. */
export function getRaceShortLabel(raceName: string, eventName: string): string {
  const cleaned = raceName.replace(eventName, '').replace(/[\s\-\u2013\u2014\u00b7]+/g, ' ').trim();
  return cleaned.length > 2 ? cleaned : raceName;
}

/** Name of the first format, printed under the card figures when it says more than the distance. */
export function getCatalogFormatName(
  event: { name: string; races: { name: string; distance_km: number }[] },
): string | null {
  const race = event.races[0];
  if (!race) return null;
  const label = getRaceShortLabel(race.name, event.name);
  return isDistanceOnlyLabel(label, race.distance_km) ? null : label;
}

/**
 * Smallest and largest usable distance among an event's formats. An unknown
 * distance is stored as 0 (or NaN) and must never pull a range down to "0–15 km".
 * Null when no format has a valid distance.
 */
export function getEventDistanceBounds(
  races: { distance_km: number }[],
): { min: number; max: number } | null {
  const distances = races
    .map((race) => race.distance_km)
    .filter((distance) => Number.isFinite(distance) && distance > 0);
  if (distances.length === 0) return null;
  return { min: Math.min(...distances), max: Math.max(...distances) };
}

/** Event location for display: the trailing ", France" adds nothing in a French catalog. */
export function formatCatalogLocation(location: string | null | undefined): string | null {
  const trimmed = location?.trim();
  if (!trimmed) return null;
  const stripped = trimmed.replace(/,\s*France\s*$/i, '').trim();
  return stripped || trimmed;
}

function dateKey(date: Date) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/**
 * "28 nov. – 6 déc. 2026" (fr) / "Nov 28 – Dec 6, 2026" (en) when the event's
 * formats run on several days, so the card agrees with the month section it sits
 * under. Null for a single-day (or undated) event: the caller keeps its own
 * single-date format. Like the section header, it ignores formats before today
 * when some are still ahead (a retained previous edition).
 */
export function formatCatalogEventDateRange(
  raceDates: (string | null | undefined)[],
  locale: 'fr' | 'en',
  now = new Date(),
): string | null {
  const parsed = raceDates
    .map((value) => (value ? parseCatalogDate(value) : null))
    .filter((date): date is Date => date !== null);
  if (parsed.length === 0) return null;

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const upcoming = parsed.filter((date) => date >= today);
  const dates = (upcoming.length > 0 ? upcoming : parsed).sort((left, right) => left.getTime() - right.getTime());
  const start = dates[0];
  const end = dates[dates.length - 1];
  if (dateKey(start) === dateKey(end)) return null;

  const tag = localeTag(locale);
  const monthDay = (date: Date) => new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' }).format(date);
  const day = (date: Date) => new Intl.DateTimeFormat(tag, { day: 'numeric' }).format(date);
  const monthDayYear = (date: Date) =>
    new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);

  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();

  let startLabel: string;
  let endLabel: string;
  if (!sameYear) {
    startLabel = monthDayYear(start);
    endLabel = monthDayYear(end);
  } else if (sameMonth) {
    startLabel = locale === 'fr' ? day(start) : monthDay(start);
    endLabel = locale === 'fr' ? monthDayYear(end) : `${day(end)}, ${end.getFullYear()}`;
  } else {
    startLabel = monthDay(start);
    endLabel = monthDayYear(end);
  }
  // Keep each date whole on one line; only the dash may break.
  return `${startLabel.replace(/ /g, ' ')} – ${endLabel.replace(/ /g, ' ')}`;
}
