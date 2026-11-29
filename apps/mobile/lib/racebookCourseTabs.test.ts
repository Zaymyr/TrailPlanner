import { describe, expect, it } from 'vitest';

import { fallbackRacebookCourseTab, resolveRacebookCourseTabKeys, shouldShowRacebookCourseTabBar } from './racebookCourseTabs';

describe('runner RaceBook course tabs', () => {
  it('keeps the historical order', () => {
    expect(resolveRacebookCourseTabKeys({ aidStations: true, relay: true, startWaves: true, awards: true }))
      .toEqual(['route', 'start-waves', 'aid-stations', 'relay', 'awards']);
  });

  it('never exposes supporter points, which belong to the Supporter Guide', () => {
    const keys: string[] = resolveRacebookCourseTabKeys({ aidStations: true, relay: true, startWaves: true, awards: true });
    expect(keys).not.toContain('supporters');
  });
});

describe('empty course sub-tabs', () => {
  const none = { aidStations: false, relay: false, startWaves: false, awards: false };

  it('keeps the route tab by default and drops it when it has no content', () => {
    expect(resolveRacebookCourseTabKeys(none)).toEqual(['route']);
    expect(resolveRacebookCourseTabKeys({ ...none, route: false })).toEqual([]);
    expect(resolveRacebookCourseTabKeys({ ...none, route: false, awards: true, startWaves: true }))
      .toEqual(['start-waves', 'awards']);
  });

  it('only shows the tab bar when there is something to switch between', () => {
    expect(shouldShowRacebookCourseTabBar([])).toBe(false);
    expect(shouldShowRacebookCourseTabBar(['route'])).toBe(false);
    expect(shouldShowRacebookCourseTabBar(['route', 'awards'])).toBe(true);
  });

  it('falls back to the first available tab', () => {
    expect(fallbackRacebookCourseTab(['awards', 'relay'])).toBe('awards');
    expect(fallbackRacebookCourseTab([])).toBe('route');
  });
});
