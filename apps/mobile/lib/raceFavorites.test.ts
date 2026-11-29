import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  isAnonymous: vi.fn(() => false),
  capture: vi.fn(),
}));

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
vi.mock('./supabase', () => ({ supabase: { auth: { getSession: mocks.getSession } } }));
vi.mock('./webApi', () => ({ WEB_API_BASE_URL: 'https://example.test' }));
vi.mock('./appSession', () => ({ isAnonymousSession: mocks.isAnonymous }));
vi.mock('./posthog', () => ({ captureAnalyticsEvent: mocks.capture }));

import {
  GUEST_FAVORITES_STORAGE_KEY,
  consumeGuestFavoriteHint,
  fetchRaceFavoriteEventIds,
  mergeFavoriteEventIds,
  readGuestFavoriteEventIds,
  saveGuestFavoriteEventIds,
  selectFollowedEvents,
  selectUpcomingFollowedEvents,
  syncGuestFavoritesToAccount,
} from './raceFavorites';

const NOW = new Date(2026, 10, 9, 12, 0);

type RaceSignals = { is_live: boolean; racebook_is_live: boolean; racebook_preview_is_visible?: boolean | null };

function row(id: string, race_date: string | null, races: RaceSignals[] = []) {
  return {
    id,
    name: id,
    location: null,
    race_date,
    thumbnail_url: null,
    races: races.map((race) => ({ racebook_preview_is_visible: null, ...race })),
  };
}

describe('selectUpcomingFollowedEvents', () => {
  it('keeps only upcoming followed events, soonest first', () => {
    const result = selectUpcomingFollowedEvents(
      [row('later', '2026-12-01'), row('past', '2026-11-01'), row('today', '2026-11-09'), row('soon', '2026-11-15')],
      NOW,
    );
    expect(result.map((event) => event.id)).toEqual(['today', 'soon', 'later']);
  });

  it('flags a RaceBook only for a live format with a live, visible publication', () => {
    const [published, hidden, draft] = selectUpcomingFollowedEvents(
      [
        row('a', '2026-11-10', [{ is_live: true, racebook_is_live: true }]),
        row('b', '2026-11-11', [{ is_live: true, racebook_is_live: true, racebook_preview_is_visible: false }]),
        row('c', '2026-11-12', [{ is_live: true, racebook_is_live: false }]),
      ],
      NOW,
    );
    expect(published.hasRacebook).toBe(true);
    expect(hidden.hasRacebook).toBe(false);
    expect(draft.hasRacebook).toBe(false);
  });
});

describe('selectFollowedEvents', () => {
  it('lists past followed events separately, most recent first', () => {
    const { upcoming, past } = selectFollowedEvents(
      [row('old', '2026-09-01'), row('soon', '2026-11-15'), row('recent', '2026-11-01')],
      NOW,
    );
    expect(upcoming.map((event) => event.id)).toEqual(['soon']);
    expect(past.map((event) => event.id)).toEqual(['recent', 'old']);
  });
});

describe('guest favorites on the device', () => {
  beforeEach(() => {
    store.clear();
    mocks.getSession.mockReset();
    mocks.isAnonymous.mockReset();
    mocks.isAnonymous.mockReturnValue(true);
    mocks.capture.mockReset();
    vi.unstubAllGlobals();
  });

  it('stores favorites deduplicated, most recent first, and clears the key when empty', async () => {
    expect(await saveGuestFavoriteEventIds(['b', 'a', 'b'])).toEqual(['b', 'a']);
    expect(await readGuestFavoriteEventIds()).toEqual(['b', 'a']);
    await saveGuestFavoriteEventIds([]);
    expect(store.has(GUEST_FAVORITES_STORAGE_KEY)).toBe(false);
  });

  it('ignores a corrupted payload', async () => {
    store.set(GUEST_FAVORITES_STORAGE_KEY, '{not json');
    expect(await readGuestFavoriteEventIds()).toEqual([]);
    store.set(GUEST_FAVORITES_STORAGE_KEY, JSON.stringify([1, 'ok', null, '']));
    expect(await readGuestFavoriteEventIds()).toEqual(['ok']);
  });

  it('shows the first-favorite hint once', async () => {
    expect(await consumeGuestFavoriteHint()).toBe(true);
    expect(await consumeGuestFavoriteHint()).toBe(false);
  });

  it('reads the device favorites for a guest, with or without a session', async () => {
    await saveGuestFavoriteEventIds(['e1']);
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 't', user: {} } } });
    expect(await fetchRaceFavoriteEventIds()).toEqual(['e1']);
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    expect(await fetchRaceFavoriteEventIds()).toEqual(['e1']);
  });
});

describe('mergeFavoriteEventIds', () => {
  it('adds guest favorites in front without duplicating those already in the account', () => {
    expect(mergeFavoriteEventIds(['a', 'b'], ['b', 'c', 'c', 'd'])).toEqual(['c', 'd', 'a', 'b']);
  });

  it('keeps the account list as is when the device has nothing new', () => {
    expect(mergeFavoriteEventIds(['a', 'b'], ['a'])).toEqual(['a', 'b']);
    expect(mergeFavoriteEventIds(['a'], [])).toEqual(['a']);
  });
});

describe('syncGuestFavoritesToAccount', () => {
  const putBodies: unknown[] = [];

  function stubAccountApi(accountIds: string[], options: { failPut?: boolean } = {}) {
    putBodies.length = 0;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: { method?: string; body?: string }) => {
      if (init?.method === 'PUT') {
        if (options.failPut) return { ok: false, json: async () => ({ message: 'nope' }) };
        const body = JSON.parse(init.body ?? '{}') as { eventIds: string[] };
        putBodies.push(body.eventIds);
        return { ok: true, json: async () => ({ eventIds: body.eventIds }) };
      }
      return { ok: true, json: async () => ({ eventIds: accountIds }) };
    }));
  }

  beforeEach(() => {
    store.clear();
    mocks.getSession.mockReset();
    mocks.isAnonymous.mockReset();
    mocks.capture.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'token', user: {} } } });
  });

  it('does nothing while the session is still anonymous and keeps the device favorites', async () => {
    mocks.isAnonymous.mockReturnValue(true);
    stubAccountApi([]);
    await saveGuestFavoriteEventIds(['e1']);
    expect(await syncGuestFavoritesToAccount()).toBe(0);
    expect(await readGuestFavoriteEventIds()).toEqual(['e1']);
    expect(putBodies).toEqual([]);
  });

  it('merges into the account, clears the device copy and reports the count', async () => {
    mocks.isAnonymous.mockReturnValue(false);
    stubAccountApi(['acc']);
    await saveGuestFavoriteEventIds(['e1', 'acc']);
    expect(await syncGuestFavoritesToAccount()).toBe(2);
    expect(putBodies).toEqual([['e1', 'acc']]);
    expect(await readGuestFavoriteEventIds()).toEqual([]);
    expect(mocks.capture).toHaveBeenCalledWith('guest favorites synced', { count: 2 });
  });

  it('skips the upload when the account already holds every device favorite', async () => {
    mocks.isAnonymous.mockReturnValue(false);
    stubAccountApi(['a', 'b']);
    await saveGuestFavoriteEventIds(['b']);
    expect(await syncGuestFavoritesToAccount()).toBe(1);
    expect(putBodies).toEqual([]);
    expect(await readGuestFavoriteEventIds()).toEqual([]);
  });

  it('is idempotent: a second run finds nothing to send', async () => {
    mocks.isAnonymous.mockReturnValue(false);
    stubAccountApi([]);
    await saveGuestFavoriteEventIds(['e1']);
    expect(await syncGuestFavoritesToAccount()).toBe(1);
    expect(await syncGuestFavoritesToAccount()).toBe(0);
    expect(putBodies).toHaveLength(1);
    expect(mocks.capture).toHaveBeenCalledTimes(1);
  });

  it('keeps the device favorites when the upload fails so the next focus retries', async () => {
    mocks.isAnonymous.mockReturnValue(false);
    stubAccountApi([], { failPut: true });
    await saveGuestFavoriteEventIds(['e1']);
    expect(await syncGuestFavoritesToAccount()).toBe(0);
    expect(await readGuestFavoriteEventIds()).toEqual(['e1']);
    expect(mocks.capture).not.toHaveBeenCalled();
  });
});
