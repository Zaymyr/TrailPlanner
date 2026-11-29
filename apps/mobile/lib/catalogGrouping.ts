import { getCatalogEventNextStartDate } from './catalogVisibility';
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
  | { kind: 'month'; id: string; label: string }
  | { kind: 'event'; id: string; event: TEvent };

/** Flat FlatList rows: a header per labelled month, then its events. */
export function flattenCatalogGroups<TEvent extends { id: string }>(
  groups: CatalogMonthGroup<TEvent>[],
): CatalogListRow<TEvent>[] {
  return groups.flatMap((group, index) => [
    ...(group.label ? [{ kind: 'month' as const, id: `month:${group.key}:${index}`, label: group.label }] : []),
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
