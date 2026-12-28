import type { PlanRow } from '../components/plans/types';
import type { RaceResult } from './raceResult';
import {
  MAX_NEARBY_DISTANCE_KM,
  rankNearbyRaces,
  type NearbyRaceCandidate,
  type RaceResultStatus,
  type RankedNearbyRace,
} from './raceResultShared';
import { supabase } from './supabase';

/** Races too close leave no time to prepare; beyond nine months the calendar is mostly empty. */
const NEARBY_MIN_DAYS = 14;
const NEARBY_MAX_DAYS = 270;
const NEARBY_QUERY_LIMIT = 1000;
const KM_PER_LATITUDE_DEGREE = 111;

type RaceResultRow = {
  race_id: string;
  status: RaceResultStatus;
  finish_minutes: number | null;
  stop_minutes: number | null;
};

type NearbyRaceRow = {
  id: string;
  name: string;
  event_id: string | null;
  race_date: string | null;
  distance_km: number | null;
  elevation_gain_m: number | null;
  elevation_loss_m: number | null;
  participation_mode: string | null;
  race_events: {
    id: string;
    name: string;
    location_city: string | null;
    location_latitude: number | string | null;
    location_longitude: number | string | null;
  } | null;
};

export type NearbyRace = RankedNearbyRace<
  NearbyRaceCandidate & { raceName: string; eventName: string; city: string | null }
>;

export async function fetchRaceResults(userId: string, raceIds: readonly string[]): Promise<RaceResult[]> {
  if (raceIds.length === 0) return [];
  const { data, error } = await supabase
    .from('race_results')
    .select('race_id, status, finish_minutes, stop_minutes')
    .eq('user_id', userId);
  if (error) throw error;
  const wanted = new Set(raceIds);
  return ((data ?? []) as RaceResultRow[])
    .filter((row) => wanted.has(row.race_id))
    .map((row) => ({
      raceId: row.race_id,
      status: row.status,
      finishMinutes: row.finish_minutes,
      stopMinutes: row.stop_minutes,
    }));
}

export async function saveRaceResult(
  userId: string,
  result: RaceResult,
  plannedMinutes: number | null,
): Promise<void> {
  const { error } = await supabase.from('race_results').upsert(
    {
      user_id: userId,
      race_id: result.raceId,
      status: result.status,
      finish_minutes: result.finishMinutes,
      stop_minutes: result.stopMinutes,
      planned_minutes: plannedMinutes && plannedMinutes > 0 ? plannedMinutes : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,race_id' },
  );
  if (error) throw error;
}

export async function fetchProfileFlatPace(userId: string): Promise<number | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('comfortable_flat_pace_min_per_km')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  const pace = Number(data?.comfortable_flat_pace_min_per_km);
  return Number.isFinite(pace) && pace > 0 ? pace : null;
}

/** Only called when the runner accepts the corrected pace. */
export async function saveProfileFlatPace(userId: string, paceMinPerKm: number): Promise<void> {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ comfortable_flat_pace_min_per_km: paceMinPerKm })
    .eq('user_id', userId)
    .select('user_id');
  if (error) throw error;
  if (!data?.length) throw new Error('Runner profile not found.');
}

function isoDay(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function toCoordinate(value: number | string | null | undefined) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Upcoming races around the place of the race just run. The position of the phone is never read: distances
 * start from the event, whose position is public in the catalog.
 */
export async function fetchNearbyRaces(plan: PlanRow, now = new Date()): Promise<NearbyRace[]> {
  const eventId = plan.races?.race_events?.id;
  if (!eventId) return [];

  const { data: event, error: eventError } = await supabase
    .from('race_events')
    .select('id, location_latitude, location_longitude')
    .eq('id', eventId)
    .maybeSingle();
  if (eventError) throw eventError;
  const latitude = toCoordinate(event?.location_latitude);
  const longitude = toCoordinate(event?.location_longitude);
  if (latitude == null || longitude == null) return [];

  const latitudeSpan = MAX_NEARBY_DISTANCE_KM / KM_PER_LATITUDE_DEGREE;
  const longitudeSpan = latitudeSpan / Math.max(0.2, Math.cos((latitude * Math.PI) / 180));
  const { data, error } = await supabase
    .from('races')
    .select(
      'id, name, event_id, race_date, distance_km, elevation_gain_m, elevation_loss_m, participation_mode, race_events!inner(id, name, location_city, location_latitude, location_longitude)',
    )
    .eq('is_live', true)
    .eq('race_events.is_live', true)
    .gt('elevation_gain_m', 0)
    .gte('race_date', isoDay(addDays(now, NEARBY_MIN_DAYS)))
    .lte('race_date', isoDay(addDays(now, NEARBY_MAX_DAYS)))
    .gte('race_events.location_latitude', latitude - latitudeSpan)
    .lte('race_events.location_latitude', latitude + latitudeSpan)
    .gte('race_events.location_longitude', longitude - longitudeSpan)
    .lte('race_events.location_longitude', longitude + longitudeSpan)
    .order('race_date')
    .limit(NEARBY_QUERY_LIMIT);
  if (error) throw error;

  const candidates = ((data ?? []) as unknown as NearbyRaceRow[]).flatMap((row) => {
    const rowLatitude = toCoordinate(row.race_events?.location_latitude);
    const rowLongitude = toCoordinate(row.race_events?.location_longitude);
    // A relay-only format is shared between runners: one runner's time says nothing about it.
    if (!row.race_events || !row.race_date || row.participation_mode === 'relay') return [];
    if (rowLatitude == null || rowLongitude == null) return [];
    return [{
      raceId: row.id,
      raceName: row.name,
      eventId: row.race_events.id,
      eventName: row.race_events.name,
      city: row.race_events.location_city,
      raceDate: row.race_date,
      distanceKm: Number(row.distance_km),
      elevationGainM: Number(row.elevation_gain_m),
      elevationLossM: row.elevation_loss_m == null ? null : Number(row.elevation_loss_m),
      latitude: rowLatitude,
      longitude: rowLongitude,
    }];
  });

  return rankNearbyRaces(
    {
      eventId,
      distanceKm: plan.planner_values.raceDistanceKm ?? 0,
      elevationGainM: plan.planner_values.elevationGain ?? 0,
      latitude,
      longitude,
    },
    candidates,
  );
}
