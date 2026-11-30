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

import {
  RECENT_RACES_MAX,
  RECENT_RACES_STORAGE_KEY,
  clearRecentRaces,
  listRecentRaces,
  recordRecentRace,
} from './recentRaces';

describe('recentRaces', () => {
  beforeEach(() => {
    store.clear();
  });

  it('lists the most recent race first and defaults to 5 entries', async () => {
    for (let i = 1; i <= 7; i += 1) {
      await recordRecentRace({ raceId: `r${i}`, name: `Race ${i}` }, i * 1000);
    }
    const list = await listRecentRaces();
    expect(list.map((race) => race.raceId)).toEqual(['r7', 'r6', 'r5', 'r4', 'r3']);
    expect((await listRecentRaces(2)).map((race) => race.raceId)).toEqual(['r7', 'r6']);
  });

  it('stores optional fields and the opening time', async () => {
    await recordRecentRace({ raceId: 'a', eventId: 'e1', name: 'Alpha', raceDate: '2027-06-01' }, 42);
    expect(await listRecentRaces()).toEqual([
      { raceId: 'a', eventId: 'e1', name: 'Alpha', raceDate: '2027-06-01', openedAt: 42 },
    ]);
    expect(RECENT_RACES_STORAGE_KEY).toBe('pace.recentRaces.v1');
  });

  it('dedupes by raceId and moves the reopened race to the top', async () => {
    await recordRecentRace({ raceId: 'a', name: 'Alpha' }, 1);
    await recordRecentRace({ raceId: 'b', name: 'Beta' }, 2);
    await recordRecentRace({ raceId: 'a', name: 'Alpha renamed' }, 3);
    const list = await listRecentRaces();
    expect(list.map((race) => race.raceId)).toEqual(['a', 'b']);
    expect(list[0].name).toBe('Alpha renamed');
  });

  it('caps the history at 10 entries, dropping the oldest', async () => {
    for (let i = 1; i <= 12; i += 1) {
      await recordRecentRace({ raceId: `r${i}`, name: `Race ${i}` }, i);
    }
    const all = await listRecentRaces(100);
    expect(all).toHaveLength(RECENT_RACES_MAX);
    expect(all[0].raceId).toBe('r12');
    expect(all[all.length - 1].raceId).toBe('r3');
  });

  it('returns an empty list on corrupted data and recovers on the next record', async () => {
    store.set(RECENT_RACES_STORAGE_KEY, '{oops');
    expect(await listRecentRaces()).toEqual([]);
    store.set(RECENT_RACES_STORAGE_KEY, JSON.stringify({ not: 'an array' }));
    expect(await listRecentRaces()).toEqual([]);
    store.set(RECENT_RACES_STORAGE_KEY, JSON.stringify([{ raceId: 1 }, null, { raceId: 'ok', name: 'Ok', openedAt: 5 }]));
    expect((await listRecentRaces()).map((race) => race.raceId)).toEqual(['ok']);

    store.set(RECENT_RACES_STORAGE_KEY, '{oops');
    await recordRecentRace({ raceId: 'x', name: 'X' }, 9);
    expect((await listRecentRaces()).map((race) => race.raceId)).toEqual(['x']);
  });

  it('clears the history', async () => {
    await recordRecentRace({ raceId: 'a', name: 'Alpha' }, 1);
    await clearRecentRaces();
    expect(await listRecentRaces()).toEqual([]);
  });
});
