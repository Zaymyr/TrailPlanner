import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
}));

import { LEGACY_PENDING_RACE_KEY, takeLegacyPendingRunnerRace } from './runnerPlanIntent';

const RACE_ID = '123e4567-e89b-12d3-a456-426614174000';
const NOW = 1_800_000_000_000;

describe('takeLegacyPendingRunnerRace', () => {
  beforeEach(() => {
    store.clear();
  });

  it('keeps reading the key and shape written by the former rememberRunnerRace', async () => {
    expect(LEGACY_PENDING_RACE_KEY).toBe('runner.pendingRace');
    store.set(LEGACY_PENDING_RACE_KEY, JSON.stringify({ raceId: RACE_ID, createdAt: NOW - 60_000 }));

    await expect(takeLegacyPendingRunnerRace(NOW)).resolves.toBe(RACE_ID);
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
  });

  it('reads the marker only once', async () => {
    store.set(LEGACY_PENDING_RACE_KEY, JSON.stringify({ raceId: RACE_ID, createdAt: NOW }));

    await takeLegacyPendingRunnerRace(NOW);
    await expect(takeLegacyPendingRunnerRace(NOW)).resolves.toBeNull();
  });

  it('drops a marker that is 24 hours old or more', async () => {
    store.set(LEGACY_PENDING_RACE_KEY, JSON.stringify({ raceId: RACE_ID, createdAt: NOW - 86_400_000 }));

    await expect(takeLegacyPendingRunnerRace(NOW)).resolves.toBeNull();
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
  });

  it('drops a marker whose race id is not a uuid', async () => {
    store.set(LEGACY_PENDING_RACE_KEY, JSON.stringify({ raceId: 'not-a-race', createdAt: NOW }));

    await expect(takeLegacyPendingRunnerRace(NOW)).resolves.toBeNull();
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
  });

  it('drops corrupted JSON without throwing', async () => {
    store.set(LEGACY_PENDING_RACE_KEY, '{not json');

    await expect(takeLegacyPendingRunnerRace(NOW)).resolves.toBeNull();
    expect(store.has(LEGACY_PENDING_RACE_KEY)).toBe(false);
  });

  it('returns null when there is no marker', async () => {
    await expect(takeLegacyPendingRunnerRace(NOW)).resolves.toBeNull();
  });
});
