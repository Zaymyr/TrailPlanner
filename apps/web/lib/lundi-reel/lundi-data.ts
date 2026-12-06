import "server-only";

import type { CourseWeatherForecast } from "@trailplanner/shared";
import { z } from "zod";

import { getReelShortName } from "../../app/admin/video-generator/reel-hook";
import { buildCourseWeather } from "../course-weather/service";
import { buildRunnerOrganizerDetails, parseOrganizerEventDetails, parseOrganizerRaceDetails } from "../organizer-dashboard-details";
import { addDays, getFormatDate } from "../reel-planner";
import type { SupabaseServiceConfig } from "../supabase";
import type { LundiRaceFacts } from "./lundi-facts";

/** Server reads of « La course du lundi » (service role): one format, its neighbours, its forecast. */

const headers = (supabase: SupabaseServiceConfig) => ({
  apikey: supabase.supabaseServiceRoleKey,
  Authorization: `Bearer ${supabase.supabaseServiceRoleKey}`,
});

const read = async (supabase: SupabaseServiceConfig, path: string) => {
  const response = await fetch(`${supabase.supabaseUrl}/rest/v1/${path}`, { headers: headers(supabase), cache: "no-store" });
  if (!response.ok) throw new Error(`Lecture du catalogue impossible (${response.status}).`);
  return response.json() as Promise<unknown>;
};

const eventSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string(),
  short_name: z.string().nullable().optional(),
  race_date: z.string().nullable().optional(),
  website_url: z.string().nullable().optional(),
  location_city: z.string().nullable().optional(),
  location_department: z.string().nullable().optional(),
  location_country: z.string().nullable().optional(),
  location_country_code: z.string().nullable().optional(),
  organizer_details: z.unknown().nullable().optional(),
});

const raceSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  distance_km: z.coerce.number().nullable(),
  elevation_gain_m: z.coerce.number().nullable(),
  race_date: z.string().nullable(),
  event_id: z.string().uuid().nullable(),
  external_site_url: z.string().nullable().optional(),
  organizer_details: z.unknown().nullable().optional(),
  race_events: eventSchema.nullable().optional(),
  edition: z.object({ start_date: z.string().nullable() }).nullable().optional(),
});

const EVENT_SELECT = "race_events(id,name,short_name,race_date,website_url,location_city,location_department,location_country,location_country_code,organizer_details)";
const EDITION_SELECT = "edition:race_event_editions!races_edition_id_fkey(start_date)";

/** Thrown when a format cannot make a reel (missing data): a message for the admin, not a crash. */
export class LundiUnavailable extends Error {}

const httpUrl = (value: string | null | undefined) => {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

/** Abroad: the country; in France: the city, else the department. */
const placeOf = (event: z.infer<typeof eventSchema> | null | undefined) => {
  if (!event) return null;
  if (event.location_country_code && event.location_country_code !== "FR" && event.location_country) return event.location_country;
  return event.location_city ?? event.location_department ?? event.location_country ?? null;
};

export type LundiRace = LundiRaceFacts & { eventId: string | null };

export const loadLundiRace = async (supabase: SupabaseServiceConfig, raceId: string): Promise<LundiRace> => {
  const [race] = z.array(raceSchema).parse(await read(supabase,
    `races?id=eq.${raceId}&select=id,name,distance_km,elevation_gain_m,race_date,event_id,external_site_url,organizer_details,${EVENT_SELECT},${EDITION_SELECT}&limit=1`));
  if (!race) throw new LundiUnavailable("Course introuvable.");
  if (!race.distance_km || race.distance_km <= 0) throw new LundiUnavailable("Distance inconnue : complète la fiche de la course.");
  const raceDate = getFormatDate({ raceDate: race.race_date, editionStartDate: race.edition?.start_date ?? null, eventDate: race.race_events?.race_date ?? null });
  if (!raceDate) throw new LundiUnavailable("Date de course inconnue : complète la fiche de la course.");
  const eventName = race.race_events?.name ?? race.name;
  const runner = buildRunnerOrganizerDetails(parseOrganizerEventDetails(race.race_events?.organizer_details), parseOrganizerRaceDetails(race.organizer_details));
  return {
    raceId: race.id,
    eventId: race.event_id,
    raceName: race.name,
    eventName,
    shortName: getReelShortName(eventName, race.race_events?.short_name ?? null),
    raceDate,
    startTime: runner.schedule.startTime ?? null,
    distanceKm: race.distance_km,
    elevationGainM: race.elevation_gain_m && race.elevation_gain_m > 0 ? race.elevation_gain_m : null,
    place: placeOf(race.race_events),
    officialUrl: httpUrl(race.race_events?.website_url) ?? httpUrl(race.external_site_url),
  };
};

const neighbourSchema = z.object({
  distance_km: z.coerce.number().nullable(),
  event_id: z.string().uuid().nullable(),
  race_events: z.object({ name: z.string(), short_name: z.string().nullable().optional(), location_country_code: z.string().nullable().optional() }).nullable().optional(),
});

const GHOST_WINDOW_DAYS = 21;

/**
 * Names the bib roller passes before it settles: two real catalogue events raced within three
 * weeks of this one, French ones first (an event without a country code counts as French, like the
 * carousels), then the ones with the longest format (deterministic, never invented).
 */
export const loadLundiGhostNames = async (supabase: SupabaseServiceConfig, race: Pick<LundiRace, "raceDate" | "eventId" | "shortName">): Promise<string[]> => {
  const from = addDays(race.raceDate, -GHOST_WINDOW_DAYS);
  const to = addDays(race.raceDate, GHOST_WINDOW_DAYS);
  const rows = z.array(neighbourSchema).parse(await read(supabase,
    `races?is_live=eq.true&race_date=gte.${from}&race_date=lte.${to}&select=distance_km,event_id,race_events(name,short_name,location_country_code)&order=distance_km.desc.nullslast&limit=300`));
  const abroad = (row: z.infer<typeof neighbourSchema>) => Boolean(row.race_events?.location_country_code && row.race_events.location_country_code !== "FR");
  const names: string[] = [];
  const seen = new Set<string>(race.eventId ? [race.eventId] : []);
  // A stable sort: the distance order of the query is kept inside each group.
  for (const row of [...rows].sort((left, right) => Number(abroad(left)) - Number(abroad(right)))) {
    if (!row.event_id || !row.race_events || seen.has(row.event_id)) continue;
    seen.add(row.event_id);
    const name = getReelShortName(row.race_events.name, row.race_events.short_name ?? null);
    if (name && name !== race.shortName && !names.includes(name)) names.push(name);
    if (names.length === 2) break;
  }
  return names;
};

export type LundiForecast = { forecast: CourseWeatherForecast | null; reason: string | null };

/**
 * The forecast of the format, through the public weather service (same visibility and horizon
 * rules). Without a forecast the reel simply has no weather chapter; `reason` tells the admin why.
 */
export const loadLundiForecast = async (supabase: SupabaseServiceConfig, raceId: string): Promise<LundiForecast> => {
  try {
    const result = await buildCourseWeather(supabase, raceId);
    if (result.kind === "not_found") return { forecast: null, reason: "Course non visible des coureurs : pas de météo." };
    if (result.body.status === "forecast") return { forecast: result.body, reason: null };
    if (result.body.status === "too_early") return { forecast: null, reason: `Prévision disponible à partir du ${result.body.availableFrom}.` };
    const reasons = { no_date: "Date inconnue.", no_route: "Ni tracé ni coordonnées de départ : pas de météo.", past: "Course passée.", provider_error: "Service météo indisponible." } as const;
    return { forecast: null, reason: reasons[result.body.reason] };
  } catch (error) {
    console.error("Lundi reel weather failed", error instanceof Error ? error.message : error);
    return { forecast: null, reason: "Météo illisible." };
  }
};

const searchRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  distance_km: z.coerce.number().nullable(),
  elevation_gain_m: z.coerce.number().nullable(),
  race_date: z.string().nullable(),
  race_events: z.object({ name: z.string(), location_city: z.string().nullable().optional() }).nullable().optional(),
  edition: z.object({ start_date: z.string().nullable() }).nullable().optional(),
});

export type LundiRaceOption = { id: string; label: string; date: string; distanceKm: number; hasElevation: boolean };

/**
 * Upcoming live formats whose name or event name contains the query, soonest first. A format is
 * dated by its own `race_date`, else by the start of its edition (like the carousels).
 */
export const searchLundiRaces = async (supabase: SupabaseServiceConfig, query: string, today: string): Promise<LundiRaceOption[]> => {
  const term = query.replace(/[%,()*\\]/g, " ").trim();
  if (term.length < 2) return [];
  const pattern = encodeURIComponent(`*${term}*`);
  const columns = "id,name,distance_km,elevation_gain_m,race_date";
  const dated = `races?is_live=eq.true&race_date=gte.${today}&distance_km=gt.0&order=race_date.asc&limit=40`;
  const byEdition = `races?is_live=eq.true&race_date=is.null&edition.start_date=gte.${today}&distance_km=gt.0&limit=40`;
  const edition = "edition:race_event_editions!races_edition_id_fkey!inner(start_date)";
  const results = await Promise.all([
    read(supabase, `${dated}&name=ilike.${pattern}&select=${columns},race_events(name,location_city)`),
    read(supabase, `${dated}&race_events.name=ilike.${pattern}&select=${columns},race_events!inner(name,location_city)`),
    read(supabase, `${byEdition}&name=ilike.${pattern}&select=${columns},race_events(name,location_city),${edition}`),
    read(supabase, `${byEdition}&race_events.name=ilike.${pattern}&select=${columns},race_events!inner(name,location_city),${edition}`),
  ]);
  const rows = results.flatMap((result) => z.array(searchRowSchema).parse(result));
  const options = new Map<string, LundiRaceOption>();
  for (const row of rows) {
    const date = row.race_date ?? row.edition?.start_date ?? null;
    if (!date || !row.distance_km) continue;
    const eventName = row.race_events?.name;
    options.set(row.id, {
      id: row.id,
      label: eventName && eventName !== row.name ? `${eventName} · ${row.name}` : row.name,
      date: date.slice(0, 10),
      distanceKm: row.distance_km,
      hasElevation: Boolean(row.elevation_gain_m && row.elevation_gain_m > 0),
    });
  }
  return Array.from(options.values()).sort((left, right) => left.date.localeCompare(right.date) || right.distanceKm - left.distanceKm).slice(0, 30);
};
