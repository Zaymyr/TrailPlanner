import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAnonymousSession } from './appSession';
import { getCatalogEventEndDate, isCatalogEventPast } from './catalogVisibility';
import { captureAnalyticsEvent } from './posthog';
import { supabase } from './supabase';
import { WEB_API_BASE_URL } from './webApi';

/** Guest (anonymous session) favorites, kept on the device until an account exists. */
export const GUEST_FAVORITES_STORAGE_KEY = 'pace.guestFavorites.v1';
/** Set once the "added to My races" hint has been shown, so it only appears for the first favorite. */
export const GUEST_FAVORITE_HINT_STORAGE_KEY = 'pace.guestFavoriteHint.v1';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True for a real race event id. Synthetic catalog groups such as `__orphans__` are not
 * favoritable: the account API and the `race_events` uuid column reject them.
 */
export function isFavoritableEventId(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function sanitizeEventIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isFavoritableEventId))];
}

/** Event ids a guest favorited on this device, most recent first. Never throws. */
export async function readGuestFavoriteEventIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_FAVORITES_STORAGE_KEY);
    return raw ? sanitizeEventIds(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

/** Replaces the guest favorites (deduplicated, order kept). */
export async function saveGuestFavoriteEventIds(eventIds: string[]): Promise<string[]> {
  const next = sanitizeEventIds(eventIds);
  if (next.length === 0) {
    await AsyncStorage.removeItem(GUEST_FAVORITES_STORAGE_KEY);
  } else {
    await AsyncStorage.setItem(GUEST_FAVORITES_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

export async function clearGuestFavoriteEventIds(): Promise<void> {
  await AsyncStorage.removeItem(GUEST_FAVORITES_STORAGE_KEY);
}

/** True exactly once per install: the caller shows the first-favorite hint when it is. */
export async function consumeGuestFavoriteHint(): Promise<boolean> {
  try {
    if (await AsyncStorage.getItem(GUEST_FAVORITE_HINT_STORAGE_KEY)) return false;
    await AsyncStorage.setItem(GUEST_FAVORITE_HINT_STORAGE_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/** Account favorites plus the guest ones not in the account yet; guest additions first. */
export function mergeFavoriteEventIds(accountEventIds: string[], guestEventIds: string[]): string[] {
  const account = new Set(accountEventIds);
  return [...guestEventIds.filter((id) => !account.has(id)), ...accountEventIds].filter(
    (id, index, all) => all.indexOf(id) === index,
  );
}

type AccountSession = { access_token: string };

async function getAccountSession(): Promise<AccountSession | null> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.access_token || isAnonymousSession(session)) return null;
  return { access_token: session.access_token };
}

async function fetchAccountFavoriteEventIds(session: AccountSession) {
  const response = await fetch(`${WEB_API_BASE_URL}/api/race-favorites`, {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  const payload = (await response.json().catch(() => null)) as { eventIds?: unknown } | null;
  if (!response.ok || !Array.isArray(payload?.eventIds)) {
    throw new Error('Unable to load race favorites.');
  }

  return payload.eventIds.filter((value): value is string => typeof value === 'string');
}

/** A rejected favorites upload; `status` lets the guest sync tell a permanent refusal from a transient one. */
export class RaceFavoritesRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'RaceFavoritesRequestError';
  }
}

/** A 4xx that retrying the same payload cannot fix (401, 408 and 429 are transient). */
function isPermanentRejection(error: unknown) {
  return (
    error instanceof RaceFavoritesRequestError
    && error.status >= 400
    && error.status < 500
    && ![401, 408, 429].includes(error.status)
  );
}

/** Replaces the account favorites with `eventIds` and returns the persisted list. */
export async function saveRaceFavoriteEventIds(eventIds: string[]) {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;

  if (!accessToken) {
    throw new Error('Missing Supabase session.');
  }

  const response = await fetch(`${WEB_API_BASE_URL}/api/race-favorites`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ eventIds }),
  });

  const payload = (await response.json().catch(() => null)) as { eventIds?: unknown; message?: string } | null;
  if (!response.ok || !Array.isArray(payload?.eventIds)) {
    throw new RaceFavoritesRequestError(payload?.message ?? 'Unable to update race favorites.', response.status);
  }

  return payload.eventIds.filter((value): value is string => typeof value === 'string');
}

let guestSyncInFlight: Promise<number> | null = null;

/**
 * Sends the favorites a guest kept on the device to the account once the session is
 * no longer anonymous, then clears the local copy. Idempotent: no local favorites or
 * a guest session is a no-op, a failed upload keeps the local copy for the next try,
 * and a favorite already in the account is not duplicated. Returns how many local
 * favorites were synced.
 */
export function syncGuestFavoritesToAccount(): Promise<number> {
  if (guestSyncInFlight) return guestSyncInFlight;

  const run = (async () => {
    try {
      const local = await readGuestFavoriteEventIds();
      if (local.length === 0) return 0;

      const session = await getAccountSession();
      if (!session) return 0;

      const accountEventIds = await fetchAccountFavoriteEventIds(session);
      const merged = mergeFavoriteEventIds(accountEventIds, local);
      if (merged.length !== accountEventIds.length) {
        try {
          await saveRaceFavoriteEventIds(merged);
        } catch (error) {
          if (!isPermanentRejection(error)) throw error;
          // The server refuses this payload for good: upload the ids one by one, drop the ones it
          // rejects, so a single bad id never blocks the others and the sync cannot retry forever.
          let accepted = accountEventIds;
          for (const id of local.filter((item) => !accountEventIds.includes(item))) {
            try {
              accepted = await saveRaceFavoriteEventIds([id, ...accepted]);
            } catch (itemError) {
              if (!isPermanentRejection(itemError)) throw itemError;
            }
          }
        }
      }
      await clearGuestFavoriteEventIds();
      captureAnalyticsEvent('guest favorites synced', { count: local.length });
      return local.length;
    } catch (error) {
      console.warn('Unable to sync guest favorites.', error);
      return 0;
    } finally {
      guestSyncInFlight = null;
    }
  })();

  guestSyncInFlight = run;
  return run;
}

/**
 * Event ids the runner follows (catalog favorites): the account list for an identified
 * runner, the favorites kept on the device for a guest.
 */
export async function fetchRaceFavoriteEventIds() {
  const session = await getAccountSession();
  if (!session) return readGuestFavoriteEventIds();
  return fetchAccountFavoriteEventIds(session);
}

export type FollowedRaceEvent = {
  id: string;
  name: string;
  location: string | null;
  race_date: string | null;
  thumbnail_url: string | null;
  /** At least one live format exposes a published RaceBook. */
  hasRacebook: boolean;
};

type FollowedRaceEventRow = {
  id: string;
  name: string;
  location: string | null;
  race_date: string | null;
  thumbnail_url: string | null;
  races: {
    race_date?: string | null;
    is_live: boolean | null;
    racebook_is_live: boolean | null;
    racebook_preview_is_visible: boolean | null;
  }[] | null;
};

function eventTime(event: FollowedRaceEvent) {
  return event.race_date ? new Date(event.race_date).getTime() : Number.MAX_SAFE_INTEGER;
}

/**
 * Followed events split for "Mes courses": upcoming ones soonest first, then
 * past ones (shown below in a "Courses passées" group) most recent first.
 */
export function selectFollowedEvents(rows: FollowedRaceEventRow[], now = new Date()) {
  const events = rows.map((row) => toFollowedEvent(row));
  const endDates = new Map(rows.map((row) => [row.id, getCatalogEventEndDate(row)]));
  const isPast = (event: FollowedRaceEvent) => isCatalogEventPast(endDates.get(event.id) ?? event.race_date, now);
  const upcoming = events
    .filter((event) => !isPast(event))
    .sort((left, right) => eventTime(left) - eventTime(right) || left.name.localeCompare(right.name));
  const past = events
    .filter((event) => isPast(event))
    .sort((left, right) => eventTime(right) - eventTime(left) || left.name.localeCompare(right.name));
  return { upcoming, past };
}

/** Upcoming followed events, soonest first. */
export function selectUpcomingFollowedEvents(rows: FollowedRaceEventRow[], now = new Date()): FollowedRaceEvent[] {
  return selectFollowedEvents(rows, now).upcoming;
}

function toFollowedEvent(row: FollowedRaceEventRow): FollowedRaceEvent {
  return {
      id: row.id,
      name: row.name,
      location: row.location,
      race_date: row.race_date,
      thumbnail_url: row.thumbnail_url,
      hasRacebook: (row.races ?? []).some((race) => (
        race.is_live === true
        && race.racebook_is_live === true
        && race.racebook_preview_is_visible !== false
      )),
  };
}

export type FollowedEvents = { upcoming: FollowedRaceEvent[]; past: FollowedRaceEvent[] };

export async function fetchFollowedEvents(): Promise<FollowedEvents> {
  // A guest who just created an account: move the device favorites to it first.
  await syncGuestFavoritesToAccount();
  const eventIds = await fetchRaceFavoriteEventIds();
  if (eventIds.length === 0) return { upcoming: [], past: [] };

  const { data, error } = await supabase
    .from('race_events')
    .select('id,name,location,race_date,thumbnail_url,races(race_date,is_live,racebook_is_live,racebook_preview_is_visible)')
    .in('id', eventIds)
    .eq('is_live', true);

  if (error) throw error;
  return selectFollowedEvents((data as FollowedRaceEventRow[] | null) ?? []);
}
