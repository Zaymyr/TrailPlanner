import "server-only";

import { z } from "zod";

import { getSupabaseServiceConfig } from "./supabase";
import { PUBLIC_RACES_CACHE_TAG } from "./public-race-cache";
import { getFrenchRegionByCode } from "./race-landing-pages";
import { chunkIds, pagedReadParams, readAllRowsById } from "./supabase-paged-read";

const raceSchema = z.object({
  id: z.string().uuid(),
  event_id: z.string().uuid().nullable(),
  edition_id: z.string().uuid().nullable().optional(),
  slug: z.string().min(1),
  name: z.string().min(1),
  race_date: z.string().nullable(),
  location_text: z.string().nullable(),
  location: z.string().nullable(),
  distance_km: z.number().nullable(),
  elevation_gain_m: z.number().nullable(),
  has_aid_stations: z.boolean().nullable().optional(),
  gpx_storage_path: z.string().nullable().optional(),
  gpx_path: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable(),
  external_site_url: z.string().nullable(),
  updated_at: z.string().nullable().optional(),
});

const eventSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  location: z.string().nullable(),
  location_city: z.string().nullable().optional(),
  location_department: z.string().nullable().optional(),
  location_region: z.string().nullable().optional(),
  location_region_code: z.string().nullable().optional(),
  location_country: z.string().nullable().optional(),
  location_country_code: z.string().nullable().optional(),
  location_latitude: z.number().nullable().optional(),
  location_longitude: z.number().nullable().optional(),
  race_date: z.string().nullable(),
  thumbnail_url: z.string().nullable(),
  website_url: z.string().nullable(),
  updated_at: z.string().nullable().optional(),
});

const eventSlugSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
});

const raceSlugRedirectSchema = z.object({
  race_id: z.string().uuid(),
});

const editionSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  updated_at: z.string().nullable().optional(),
});

export type PublicRace = {
  id: string;
  eventId: string | null;
  editionId: string | null;
  eventEditionSlug: string | null;
  /** Durable year-free event hub slug (`race_events.slug`), null when unavailable. */
  eventSlug?: string | null;
  slug: string;
  name: string;
  eventName: string | null;
  date: string | null;
  location: string | null;
  locationCity: string | null;
  locationDepartment: string | null;
  locationRegion: string | null;
  locationCountry: string | null;
  /** ISO 3166-1 alpha-2 code of the event's country. */
  countryCode?: string | null;
  /** French region landing-page slug, derived from the normalized INSEE region code only. */
  regionSlug?: string | null;
  /** Centre of the event's town, never the start line; null when unknown. */
  latitude?: number | null;
  longitude?: number | null;
  searchTerms: string[];
  distanceKm: number | null;
  elevationGainM: number | null;
  /** Catalogue flag `races.has_aid_stations`; undefined when the row was not read. */
  hasAidStations?: boolean;
  /** True when a GPX trace is stored (`gpx_storage_path` or `gpx_path`); undefined when not read. */
  hasRoute?: boolean;
  raceThumbnailUrl: string | null;
  eventThumbnailUrl: string | null;
  thumbnailUrl: string | null;
  externalSiteUrl: string | null;
  eventWebsiteUrl: string | null;
  updatedAt: string | null;
};

export const PUBLIC_RACES_REVALIDATE_SECONDS = 900;

export type PublicRaceSlugResolution = {
  race: PublicRace;
  shouldRedirect: boolean;
};

const raceSelect = [
  "id",
  "event_id",
  "edition_id",
  "slug",
  "name",
  "race_date",
  "location_text",
  "location",
  "distance_km",
  "elevation_gain_m",
  "has_aid_stations",
  "gpx_storage_path",
  "gpx_path",
  "thumbnail_url",
  "external_site_url",
  "updated_at",
].join(",");

const eventSelect = [
  "id",
  "name",
  "location",
  "location_city",
  "location_department",
  "location_region",
  "location_region_code",
  "location_country",
  "location_country_code",
  "location_latitude",
  "location_longitude",
  "race_date",
  "thumbnail_url",
  "website_url",
  "updated_at",
].join(",");

/**
 * Public catalogue reads must never hang a page render: a Supabase connection
 * that stalls used to keep /courses pages busy until Vercel's 300 s timeout.
 */
export const PUBLIC_RACES_FETCH_TIMEOUT_MS = 8_000;

/**
 * Thrown when Supabase cannot answer (network failure, timeout, 5xx). Pages
 * let it propagate: Next then keeps serving the last generated page (ISR)
 * instead of caching a 404 or an empty page during a transient outage.
 */
export class PublicRacesUnavailableError extends Error {
  /** HTTP status answered by Supabase, null when it did not answer or the body was invalid. */
  readonly status: number | null;

  constructor(message: string, options?: { cause?: unknown; status?: number }) {
    super(message, options);
    this.name = "PublicRacesUnavailableError";
    this.status = options?.status ?? null;
  }
}

export const isPublicRacesUpstreamFailure = (error: unknown): boolean => {
  if (error instanceof PublicRacesUnavailableError) return true;
  if (!(error instanceof Error)) return false;
  // undici network errors ("fetch failed") and AbortSignal.timeout().
  return (
    (error instanceof TypeError && error.message === "fetch failed") ||
    error.name === "TimeoutError" ||
    error.name === "AbortError"
  );
};

export const publicRacesFetchSignal = () => AbortSignal.timeout(PUBLIC_RACES_FETCH_TIMEOUT_MS);

const fetchPublicRows = async <T>(
  path: string,
  schema: z.ZodType<T>,
  options: { strict?: boolean } = {},
): Promise<T[]> => {
  const config = getSupabaseServiceConfig();
  if (!config) return [];

  try {
    const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: config.supabaseServiceRoleKey,
        Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      },
      next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: [PUBLIC_RACES_CACHE_TAG] },
      signal: publicRacesFetchSignal(),
    });

    if (!response.ok) {
      console.error("Unable to load public race catalog", response.status, await response.text());
      if (options.strict && response.status >= 500) {
        throw new PublicRacesUnavailableError(`Supabase public race read failed (${response.status})`);
      }
      return [];
    }

    const parsed = z.array(schema).safeParse(await response.json());
    if (!parsed.success) {
      console.error("Unable to parse public race catalog", parsed.error.flatten());
      return [];
    }

    return parsed.data;
  } catch (error) {
    if (options.strict && isPublicRacesUpstreamFailure(error)) {
      throw error instanceof PublicRacesUnavailableError
        ? error
        : new PublicRacesUnavailableError("Supabase public race read failed", { cause: error });
    }
    console.error("Unexpected error while loading public race catalog", error);
    return [];
  }
};

const fetchPublicEditionRows = async (path: string): Promise<z.infer<typeof editionSchema>[]> => {
  const config = getSupabaseServiceConfig();
  if (!config) return [];
  try {
    const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: config.supabaseServiceRoleKey,
        Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      },
      next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: [PUBLIC_RACES_CACHE_TAG] },
      signal: publicRacesFetchSignal(),
    });
    if (!response.ok) return [];
    const parsed = z.array(editionSchema).safeParse(await response.json());
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

/**
 * Event hub slugs are read separately and leniently: a missing column (web
 * deployed before its migration) only disables hub links instead of emptying
 * the catalog.
 */
const fetchEventSlugs = async (filter: string): Promise<Map<string, string>> => {
  const config = getSupabaseServiceConfig();
  if (!config) return new Map();
  try {
    const response = await fetch(`${config.supabaseUrl}/rest/v1/race_events?select=id,slug&${filter}`, {
      headers: {
        apikey: config.supabaseServiceRoleKey,
        Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      },
      next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: [PUBLIC_RACES_CACHE_TAG] },
      signal: publicRacesFetchSignal(),
    });
    if (!response.ok) return new Map();
    const parsed = z.array(eventSlugSchema).safeParse(await response.json());
    return parsed.success ? new Map(parsed.data.map((row) => [row.id, row.slug])) : new Map();
  } catch {
    return new Map();
  }
};

const toPublicRace = (
  race: z.infer<typeof raceSchema>,
  event: z.infer<typeof eventSchema> | undefined,
  edition: z.infer<typeof editionSchema> | undefined,
  eventSlug: string | null = null,
): PublicRace => ({
  id: race.id,
  eventId: race.event_id,
  editionId: race.edition_id ?? null,
  eventEditionSlug: edition?.slug ?? null,
  // A hub only exists through edition-attached formats: a legacy format
  // without an edition must not link to a hub that would not resolve.
  eventSlug: event && race.edition_id ? eventSlug : null,
  slug: race.slug,
  name: race.name,
  eventName: event?.name ?? null,
  date: race.race_date ?? event?.race_date ?? null,
  location: race.location_text ?? race.location ?? event?.location ?? null,
  locationCity: event?.location_city ?? null,
  locationDepartment: event?.location_department ?? null,
  locationRegion: event?.location_region ?? null,
  locationCountry: event?.location_country ?? null,
  countryCode: event?.location_country_code ?? null,
  regionSlug: event?.location_country_code === "FR" ? getFrenchRegionByCode(event.location_region_code)?.slug ?? null : null,
  latitude: event?.location_latitude ?? null,
  longitude: event?.location_longitude ?? null,
  searchTerms: Array.from(
    new Set(
      [
        race.location_text,
        race.location,
        event?.location,
        event?.location_city,
        event?.location_department,
        event?.location_region,
        event?.location_country,
      ].filter((value): value is string => Boolean(value)),
    ),
  ),
  distanceKm: race.distance_km,
  elevationGainM: race.elevation_gain_m,
  hasAidStations: race.has_aid_stations === true,
  hasRoute: Boolean(race.gpx_storage_path || race.gpx_path),
  raceThumbnailUrl: race.thumbnail_url,
  eventThumbnailUrl: event?.thumbnail_url ?? null,
  thumbnailUrl: race.thumbnail_url ?? event?.thumbnail_url ?? null,
  externalSiteUrl: race.external_site_url,
  eventWebsiteUrl: event?.website_url ?? null,
  updatedAt: [race.updated_at, event?.updated_at, edition?.updated_at]
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1) ?? null,
});

export const getPublicRaceRegistrationUrl = (race: PublicRace) => {
  const candidates = [race.eventWebsiteUrl, race.externalSiteUrl];
  return candidates.find((value): value is string => Boolean(value && /^https?:\/\//i.test(value))) ?? null;
};

/**
 * One catalogue read, all or nothing: any failure throws, so that ISR and the
 * data cache keep their last good version instead of publishing a catalogue
 * with missing races.
 */
const fetchCatalogRows = async <T>(path: string, schema: z.ZodType<T>): Promise<T[]> => {
  const config = getSupabaseServiceConfig();
  if (!config) return [];

  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: config.supabaseServiceRoleKey,
        Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      },
      next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: [PUBLIC_RACES_CACHE_TAG] },
      signal: publicRacesFetchSignal(),
    });
    body = response.ok ? await response.json() : null;
  } catch (error) {
    throw new PublicRacesUnavailableError("Supabase public catalog read failed", { cause: error });
  }

  if (!response.ok) {
    throw new PublicRacesUnavailableError(`Supabase public catalog read failed (${response.status})`, { status: response.status });
  }
  const parsed = z.array(schema).safeParse(body);
  if (!parsed.success) {
    throw new PublicRacesUnavailableError("Unable to parse public race catalog", { cause: parsed.error });
  }
  return parsed.data;
};

const fetchAllCatalogRows = <T extends { id: string }>(path: string, schema: z.ZodType<T>): Promise<T[]> =>
  readAllRowsById((afterId) => fetchCatalogRows(`${path}&${pagedReadParams(afterId)}`, schema));

/** Same leniency as `fetchEventSlugs`: only a missing slug column disables hub links. */
const fetchAllEventSlugs = async (): Promise<Map<string, string>> => {
  try {
    const rows = await fetchAllCatalogRows("race_events?select=id,slug&is_live=eq.true", eventSlugSchema);
    return new Map(rows.map((row) => [row.id, row.slug]));
  } catch (error) {
    if (error instanceof PublicRacesUnavailableError && error.status === 400) return new Map();
    throw error;
  }
};

/** Pages are read by id: restore the catalogue order (date ascending, undated last, then name). */
const compareCatalogRaces = (left: z.infer<typeof raceSchema>, right: z.infer<typeof raceSchema>) => {
  if (left.race_date !== right.race_date) {
    if (!left.race_date) return 1;
    if (!right.race_date) return -1;
    return left.race_date < right.race_date ? -1 : 1;
  }
  return left.name.localeCompare(right.name, "fr") || (left.id < right.id ? -1 : 1);
};

/**
 * Every web-public race. Throws `PublicRacesUnavailableError` when any part of
 * the catalogue cannot be read: it never returns a partial list.
 */
export async function getPublicRaces(): Promise<PublicRace[]> {
  const [raceRows, events, eventSlugs] = await Promise.all([
    fetchAllCatalogRows(`races?select=${raceSelect}&web_catalog_is_live=eq.true&is_public=eq.true`, raceSchema),
    fetchAllCatalogRows(`race_events?select=${eventSelect}&is_live=eq.true`, eventSchema),
    fetchAllEventSlugs(),
  ]);
  const races = [...raceRows].sort(compareCatalogRaces);
  const eventsById = new Map(events.map((event) => [event.id, event]));
  const editionIds = Array.from(new Set(races.map((race) => race.edition_id).filter((id): id is string => Boolean(id)))).sort();
  const editions = (await Promise.all(chunkIds(editionIds).map((ids) =>
    fetchCatalogRows(`race_event_editions?select=id,slug,updated_at&id=in.(${ids.map(encodeURIComponent).join(",")})`, editionSchema),
  ))).flat();
  const editionsById = new Map(editions.map((edition) => [edition.id, edition]));

  return races
    .filter((race) => !race.event_id || eventsById.has(race.event_id))
    .map((race) => toPublicRace(
      race,
      race.event_id ? eventsById.get(race.event_id) : undefined,
      race.edition_id ? editionsById.get(race.edition_id) : undefined,
      race.event_id ? eventSlugs.get(race.event_id) ?? null : null,
    ));
}

export async function getPublicRace(slug: string): Promise<PublicRace | null> {
  const encodedSlug = encodeURIComponent(slug);
  const races = await fetchPublicRows(
    `races?select=${raceSelect}&slug=eq.${encodedSlug}&web_catalog_is_live=eq.true&is_public=eq.true&limit=1`,
    raceSchema,
    { strict: true },
  );
  return loadPublicRace(races[0]);
}

const loadPublicRace = async (
  race: z.infer<typeof raceSchema> | undefined,
): Promise<PublicRace | null> => {
  if (!race) return null;

  const [events, editions, eventSlugs] = await Promise.all([
    race.event_id
      ? fetchPublicRows(
          `race_events?select=${eventSelect}&id=eq.${encodeURIComponent(race.event_id)}&is_live=eq.true&limit=1`,
          eventSchema,
          { strict: true },
        )
      : [],
    race.edition_id
      ? fetchPublicEditionRows(
          `race_event_editions?select=id,slug,updated_at&id=eq.${encodeURIComponent(race.edition_id)}&limit=1`,
        )
      : [],
    race.event_id
      ? fetchEventSlugs(`id=eq.${encodeURIComponent(race.event_id)}&is_live=eq.true&limit=1`)
      : new Map<string, string>(),
  ]);

  // A format attached to an unpublished event must not become public merely
  // because its own flags are still live.
  if (race.event_id && !events[0]) return null;

  return toPublicRace(race, events[0], editions[0], race.event_id ? eventSlugs.get(race.event_id) ?? null : null);
};

export async function resolvePublicRaceSlug(slug: string): Promise<PublicRaceSlugResolution | null> {
  const race = await getPublicRace(slug);
  if (race) return { race, shouldRedirect: false };

  const encodedSlug = encodeURIComponent(slug);
  const redirects = await fetchPublicRows(
    `race_slug_redirects?select=race_id&old_slug=eq.${encodedSlug}&limit=1`,
    raceSlugRedirectSchema,
    { strict: true },
  );
  const redirect = redirects[0];
  if (!redirect) return null;

  const races = await fetchPublicRows(
    `races?select=${raceSelect}&id=eq.${encodeURIComponent(redirect.race_id)}&web_catalog_is_live=eq.true&is_public=eq.true&limit=1`,
    raceSchema,
    { strict: true },
  );
  const canonicalRace = await loadPublicRace(races[0]);
  return canonicalRace ? { race: canonicalRace, shouldRedirect: true } : null;
}
