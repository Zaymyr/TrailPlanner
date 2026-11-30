import { describe, expect, it } from 'vitest';

import {
  buildEventSeedProfile,
  formatCatalogEventDateRange,
  formatCatalogLocation,
  flattenCatalogGroups,
  getEventDistanceBounds,
  formatCatalogMonthLabel,
  groupCatalogEventsByMonth,
  isDistanceOnlyLabel,
} from './catalogGrouping';

const NOW = new Date(2026, 10, 29, 9);
const EARLY = new Date(2026, 10, 1, 9);
const event = (id: string, date: string | null) => ({
  id,
  race_date: date,
  races: date ? [{ race_date: date }] : [],
});

describe('groupCatalogEventsByMonth', () => {
  it('opens a section per month in the order of the sorted list', () => {
    const groups = groupCatalogEventsByMonth(
      [event('a', '2026-11-29'), event('b', '2026-12-04'), event('c', '2026-12-20'), event('d', '2027-01-09')],
      'fr',
      NOW,
    );
    expect(groups.map((group) => [group.key, group.events.map((item) => item.id)])).toEqual([
      ['2026-11', ['a']],
      ['2026-12', ['b', 'c']],
      ['2027-01', ['d']],
    ]);
    expect(groups.map((group) => group.label)).toEqual(['Novembre 2026', 'Décembre 2026', 'Janvier 2027']);
  });

  it('formats headers with the locale', () => {
    expect(formatCatalogMonthLabel(new Date(2026, 11, 1), 'en')).toBe('December 2026');
    expect(formatCatalogMonthLabel(new Date(2026, 11, 1), 'fr')).toBe('Décembre 2026');
  });

  it('groups a retained past edition under the next upcoming format month', () => {
    const retained = {
      id: 'retained',
      race_date: '2026-11-28',
      races: [{ race_date: '2026-11-28' }, { race_date: '2027-03-06' }],
    };
    const [group] = groupCatalogEventsByMonth([retained], 'fr', NOW);
    expect(group.key).toBe('2027-03');
  });

  it('gives undated events one headerless group', () => {
    const groups = groupCatalogEventsByMonth([event('a', '2026-12-04'), event('x', null), event('y', null)], 'fr', NOW);
    expect(groups.map((group) => group.key)).toEqual(['2026-12', 'undated']);
    expect(groups[1].label).toBeNull();
    expect(groups[1].events).toHaveLength(2);
  });
});

describe('flattenCatalogGroups', () => {
  it('emits a header row before each labelled group and none for undated events', () => {
    const rows = flattenCatalogGroups(
      groupCatalogEventsByMonth([event('a', '2026-12-04'), event('x', null)], 'fr', NOW),
    );
    expect(rows.map((row) => (row.kind === 'month' ? `# ${row.label}` : row.id))).toEqual(['# Décembre 2026', 'a', 'x']);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });
});

describe('buildEventSeedProfile', () => {
  it('is deterministic per id and differs between ids', () => {
    expect(buildEventSeedProfile('event-1')).toEqual(buildEventSeedProfile('event-1'));
    expect(buildEventSeedProfile('event-1')).not.toEqual(buildEventSeedProfile('event-2'));
  });

  it('returns a usable profile', () => {
    const profile = buildEventSeedProfile('event-1');
    expect(profile.length).toBeGreaterThanOrEqual(2);
    expect(profile.every((point) => Number.isFinite(point.elevationM) && point.elevationM >= 0)).toBe(true);
  });
});

describe('isDistanceOnlyLabel', () => {
  it('detects a label that only repeats the distance', () => {
    expect(isDistanceOnlyLabel('30 km', 30)).toBe(true);
    expect(isDistanceOnlyLabel('30K', 30.2)).toBe(true);
    expect(isDistanceOnlyLabel('12,5 km', 12.5)).toBe(true);
    expect(isDistanceOnlyLabel('30', 30)).toBe(true);
  });

  it('keeps a real format name', () => {
    expect(isDistanceOnlyLabel('Trail des Crêtes', 30)).toBe(false);
    expect(isDistanceOnlyLabel('Ultra 80 km', 80)).toBe(false);
    expect(isDistanceOnlyLabel('42 km', 30)).toBe(false);
  });
});

describe('getEventDistanceBounds', () => {
  it('ignores unknown distances stored as 0 or not finite', () => {
    expect(getEventDistanceBounds([{ distance_km: 0 }, { distance_km: 15 }, { distance_km: 9.5 }])).toEqual({ min: 9.5, max: 15 });
    expect(getEventDistanceBounds([{ distance_km: Number.NaN }, { distance_km: -3 }, { distance_km: 42 }])).toEqual({ min: 42, max: 42 });
  });

  it('is null when no distance is usable', () => {
    expect(getEventDistanceBounds([])).toBeNull();
    expect(getEventDistanceBounds([{ distance_km: 0 }])).toBeNull();
  });
});

describe('formatCatalogLocation', () => {
  it('drops a trailing France only', () => {
    expect(formatCatalogLocation('Roquefort-sur-Soulzon, Aveyron, France')).toBe('Roquefort-sur-Soulzon, Aveyron');
    expect(formatCatalogLocation('Hyères (Var)')).toBe('Hyères (Var)');
    expect(formatCatalogLocation('France')).toBe('France');
    expect(formatCatalogLocation('  ')).toBeNull();
    expect(formatCatalogLocation(null)).toBeNull();
  });
});

describe('formatCatalogEventDateRange', () => {
  const nbsp = (value: string) => value.replace(/ /g, ' ');

  it('prints the span of a multi-day event, in both locales', () => {
    expect(formatCatalogEventDateRange(['2026-11-28', '2026-12-06', '2026-12-04'], 'fr', EARLY))
      .toBe(`${nbsp('28 nov.')} – ${nbsp('6 déc. 2026')}`);
    expect(formatCatalogEventDateRange(['2026-11-28', '2026-12-06'], 'en', EARLY))
      .toBe(`${nbsp('Nov 28')} – ${nbsp('Dec 6, 2026')}`);
  });

  it('keeps the month once when the event stays in one month', () => {
    expect(formatCatalogEventDateRange(['2026-12-04', '2026-12-06'], 'fr', NOW))
      .toBe(`4 – ${nbsp('6 déc. 2026')}`);
    expect(formatCatalogEventDateRange(['2026-12-04', '2026-12-06'], 'en', NOW))
      .toBe(`${nbsp('Dec 4')} – ${nbsp('6, 2026')}`);
  });

  it('shows both years when the event crosses New Year', () => {
    expect(formatCatalogEventDateRange(['2026-12-30', '2027-01-02'], 'fr', NOW)).toContain('2026');
    expect(formatCatalogEventDateRange(['2026-12-30', '2027-01-02'], 'fr', NOW)).toContain('2027');
  });

  it('is null for a single-day or undated event', () => {
    expect(formatCatalogEventDateRange(['2026-12-06', '2026-12-06'], 'fr', NOW)).toBeNull();
    expect(formatCatalogEventDateRange([null, undefined], 'fr', NOW)).toBeNull();
    expect(formatCatalogEventDateRange([], 'en', NOW)).toBeNull();
  });

  it('ignores a retained past edition like the month section does', () => {
    expect(formatCatalogEventDateRange(['2026-11-20', '2026-12-04'], 'fr', NOW)).toBeNull();
  });
});
