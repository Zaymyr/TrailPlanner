import type { PlanRow } from '../components/plans/types';
import { readOfflineCache, writeOfflineCache } from './offlineCache';
import { buildUserScopedOfflineKey } from './offlineCacheFormat';
import { fetchRaceFavoriteEventIds, syncGuestFavoritesToAccount } from './raceFavorites';
import type { RaceResult } from './raceResult';
import { fetchRaceResults } from './raceResultApi';
import type { SeasonEvent, SeasonFormat, SeasonRow, SeasonStatus } from './season';
import { supabase } from './supabase';

const FORMAT_COLUMNS =
  'id,name,race_date,distance_km,elevation_gain_m,elevation_loss_m,is_live,racebook_is_live,racebook_preview_is_visible,participation_mode';
const ROW_COLUMNS =
  `id,race_id,event_id,status,is_goal,is_secondary_goal,race_name,event_name,race_date,location,distance_km,elevation_gain_m,race_request_id,races(${FORMAT_COLUMNS},event_id)`;

export type SeasonProfile = {
  comfortable_flat_pace_min_per_km: number | string | null;
  utmb_index: number | string | null;
  itra_index: number | string | null;
};

export type SeasonData = {
  favoriteEventIds: string[];
  events: SeasonEvent[];
  rows: SeasonRow[];
  results: RaceResult[];
  profile: SeasonProfile | null;
};

export const EMPTY_SEASON_DATA: SeasonData = { favoriteEventIds: [], events: [], rows: [], results: [], profile: null };

async function fetchSeasonRows(userId: string): Promise<SeasonRow[]> {
  const { data, error } = await supabase.from('user_season_races').select(ROW_COLUMNS).eq('user_id', userId);
  if (error) throw error;
  return (data ?? []) as unknown as SeasonRow[];
}

async function fetchSeasonProfile(userId: string): Promise<SeasonProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('comfortable_flat_pace_min_per_km,utmb_index,itra_index')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as SeasonProfile | null;
}

async function fetchSeasonEvents(eventIds: string[]): Promise<SeasonEvent[]> {
  if (eventIds.length === 0) return [];
  const { data, error } = await supabase
    .from('race_events')
    .select(`id,name,location,race_date,website_url,races(${FORMAT_COLUMNS})`)
    .in('id', eventIds)
    .eq('is_live', true);
  if (error) throw error;
  return (data ?? []) as unknown as SeasonEvent[];
}

/** Everything the season adds to the plans. `userId` is null for a guest who never opened a session. */
export async function fetchSeasonData(userId: string | null, plans: readonly PlanRow[]): Promise<SeasonData> {
  // A guest who just created an account: move the device favorites to it first.
  await syncGuestFavoritesToAccount();
  const [favoriteEventIds, rows, profile] = await Promise.all([
    fetchRaceFavoriteEventIds(),
    userId ? fetchSeasonRows(userId) : [],
    userId ? fetchSeasonProfile(userId) : null,
  ]);
  const eventIds = new Set(favoriteEventIds);
  const raceIds = new Set<string>();
  for (const row of rows) {
    const eventId = row.races?.event_id ?? row.event_id;
    if (eventId) eventIds.add(eventId);
    if (row.race_id) raceIds.add(row.race_id);
  }
  for (const plan of plans) {
    if (plan.races?.race_events?.id) eventIds.add(plan.races.race_events.id);
    if (plan.race_id) raceIds.add(plan.race_id);
  }
  const [events, results] = await Promise.all([
    fetchSeasonEvents([...eventIds]),
    userId ? fetchRaceResults(userId, [...raceIds]) : [],
  ]);
  const data = { favoriteEventIds, events, rows, results, profile };
  if (userId) void writeOfflineCache('season', buildUserScopedOfflineKey(userId), data);
  return data;
}

export async function readOfflineSeasonData(userId: string | null): Promise<SeasonData | null> {
  return userId ? (await readOfflineCache<SeasonData>('season', buildUserScopedOfflineKey(userId)))?.data ?? null : null;
}

/** What identifies a race in the season: a catalog format, with a copy that outlives it. */
export type SeasonRaceInput = {
  event: Pick<SeasonEvent, 'name' | 'location' | 'race_date'>;
  format: Pick<SeasonFormat, 'id' | 'name' | 'race_date' | 'distance_km' | 'elevation_gain_m'>;
};

/** Figures out of the accepted range are dropped: a copy must never block the runner. */
function inRange(value: number | string | null | undefined, min: number, max: number) {
  const parsed = value == null || value === '' ? Number.NaN : Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function raceColumns({ event, format }: SeasonRaceInput) {
  return {
    race_id: format.id,
    race_name: format.name.slice(0, 200),
    event_name: (event.name.trim() || format.name).slice(0, 200),
    race_date: format.race_date ?? event.race_date,
    location: event.location?.slice(0, 200) ?? null,
    distance_km: inRange(format.distance_km, 0.01, 1000),
    elevation_gain_m: inRange(format.elevation_gain_m, 0, 100000),
  };
}

export type SeasonRowPatch = { status?: SeasonStatus; is_goal?: boolean; is_secondary_goal?: boolean };

/** One main goal at a time: the previous one steps down to a training race first. */
export async function clearSeasonGoal(userId: string): Promise<void> {
  const { error } = await supabase
    .from('user_season_races')
    .update({ is_goal: false })
    .eq('user_id', userId)
    .eq('is_goal', true);
  if (error) throw error;
}

/** Adds a catalog race, or updates it when the runner already has it. */
export async function upsertSeasonRace(userId: string, race: SeasonRaceInput, patch: SeasonRowPatch = {}): Promise<void> {
  const { error } = await supabase.from('user_season_races').upsert(
    { user_id: userId, ...raceColumns(race), ...patch, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,race_id' },
  );
  if (error) throw error;
}

export async function updateSeasonRow(userId: string, rowId: string, patch: SeasonRowPatch, race?: SeasonRaceInput): Promise<void> {
  const { data, error } = await supabase
    .from('user_season_races')
    .update({ ...patch, ...(race ? raceColumns(race) : {}), updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('id', rowId)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Season race not found.');
}

export async function deleteSeasonRow(userId: string, rowId: string): Promise<void> {
  const { error } = await supabase.from('user_season_races').delete().eq('user_id', userId).eq('id', rowId);
  if (error) throw error;
}

/** A removed heart forgets the chosen distance; a declared registration or a goal, main or secondary, stays. */
export async function deleteInterestedRows(userId: string, raceIds: readonly string[]): Promise<void> {
  if (raceIds.length === 0) return;
  const { error } = await supabase
    .from('user_season_races')
    .delete()
    .eq('user_id', userId)
    .eq('status', 'interested')
    .eq('is_goal', false)
    .eq('is_secondary_goal', false)
    .in('race_id', [...raceIds]);
  if (error) throw error;
}

export type ManualSeasonRace = {
  name: string;
  location: string;
  /** YYYY-MM-DD */
  date: string;
  distanceKm: number | null;
  elevationGainM: number | null;
  status: SeasonStatus;
};

/** A race missing from the catalog: in the season at once, and requested so that it can be added. */
export async function addManualSeasonRace(userId: string, race: ManualSeasonRace): Promise<void> {
  const { data, error } = await supabase
    .from('race_requests')
    .insert({ user_id: userId, race_name: race.name, location: race.location, requested_date: race.date })
    .select('id')
    .single();
  // The request only serves the catalog: its failure must not keep the race out of the season.
  if (error) console.warn('Unable to request the race.', error);
  const { error: insertError } = await supabase.from('user_season_races').insert({
    user_id: userId,
    status: race.status,
    event_name: race.name,
    race_date: race.date,
    location: race.location,
    distance_km: race.distanceKm,
    elevation_gain_m: race.elevationGainM,
    race_request_id: data?.id ?? null,
  });
  if (insertError) throw insertError;
}

export type SeasonAnswer = {
  flatPaceMinPerKm: number;
  /** Kept in the profile when the runner answered with a rating. */
  rating?: { source: 'utmb' | 'itra'; value: number };
};

/** The last answer wins: every kind of answer ends as the one flat pace the app already uses. */
export async function saveSeasonAnswer(userId: string, answer: SeasonAnswer): Promise<void> {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({
      comfortable_flat_pace_min_per_km: answer.flatPaceMinPerKm,
      ...(answer.rating ? { [answer.rating.source === 'utmb' ? 'utmb_index' : 'itra_index']: answer.rating.value } : {}),
    })
    .eq('user_id', userId)
    .select('user_id');
  if (error) throw error;
  if (!data?.length) throw new Error('Runner profile not found.');
}

/** True when the runner already chose one of these formats; unreadable counts as "not chosen". */
export async function hasChosenFormat(raceIds: readonly string[]): Promise<boolean> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId || raceIds.length === 0) return false;
  const { data, error } = await supabase
    .from('user_season_races')
    .select('id')
    .eq('user_id', userId)
    .in('race_id', [...raceIds])
    .limit(1);
  return !error && (data?.length ?? 0) > 0;
}
