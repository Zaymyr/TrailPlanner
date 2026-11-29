/**
 * Sub-tabs of the runner RaceBook › Course section.
 *
 * Supporter points ("Où encourager") are deliberately absent: they live only
 * in the Livret supporter (Supporter Guide) to keep the runner book
 * focused on running. The runner Course tab links to that guide instead.
 */
export type RacebookCourseTabKey = 'route' | 'start-waves' | 'aid-stations' | 'relay' | 'awards';

/**
 * A sub-tab without content is not offered. `route` defaults to true so older
 * callers keep the historical always-present first tab; pass `false` when the
 * format publishes neither a map nor an elevation profile.
 */
export function resolveRacebookCourseTabKeys(input: {
  aidStations: boolean;
  relay: boolean;
  startWaves: boolean;
  awards: boolean;
  route?: boolean;
}): RacebookCourseTabKey[] {
  const keys: RacebookCourseTabKey[] = [];
  if (input.route !== false) keys.push('route');
  if (input.startWaves) keys.push('start-waves');
  if (input.aidStations) keys.push('aid-stations');
  if (input.relay) keys.push('relay');
  if (input.awards) keys.push('awards');
  return keys;
}

/** The sub-tab bar only helps when there is something to switch between. */
export function shouldShowRacebookCourseTabBar(keys: readonly RacebookCourseTabKey[]): boolean {
  return keys.length > 1;
}

/** Tab to show when the requested one is not offered (first available, else route). */
export function fallbackRacebookCourseTab(keys: readonly RacebookCourseTabKey[]): RacebookCourseTabKey {
  return keys[0] ?? 'route';
}
