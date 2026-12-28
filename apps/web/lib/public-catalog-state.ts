import { serviceRestHeaders } from "./admin-service-rest";
import type { SupabaseServiceConfig } from "./supabase";

/**
 * Columns that the public lists, slugs and sitemap show (see `raceSelect` / `eventSelect` in
 * `public-races.ts`), without `updated_at`: every save touches it, and a sitemap date may lag by
 * the 15-minute TTL. Add a column here when a public list starts reading it.
 */
const RACE_COLUMNS = [
  "id", "event_id", "edition_id", "slug", "name", "race_date", "location_text", "location", "distance_km",
  "elevation_gain_m", "has_aid_stations", "gpx_storage_path", "gpx_path", "thumbnail_url", "external_site_url",
].join(",");
const EVENT_COLUMNS = [
  "id", "slug", "is_live", "name", "location", "location_city", "location_department", "location_region",
  "location_region_code", "location_country", "location_country_code", "location_latitude", "location_longitude",
  "race_date", "thumbnail_url", "website_url",
].join(",");
const EDITION_COLUMNS = "id,slug,edition_year,start_date,end_date";

const STATE_READ_TIMEOUT_MS = 5_000;

/**
 * What the public catalogue shows of one event, as a comparable string. `null` means unknown (failed
 * read). An event without any web-public format shows nothing, so its edits never change the state.
 */
export async function readPublicCatalogState(
  config: SupabaseServiceConfig,
  eventId: string | null | undefined,
): Promise<string | null> {
  if (!eventId) return null;
  try {
    const response = await fetch(
      `${config.supabaseUrl}/rest/v1/race_events?id=eq.${encodeURIComponent(eventId)}` +
        `&select=${EVENT_COLUMNS},race_event_editions(${EDITION_COLUMNS}),races(${RACE_COLUMNS})` +
        "&races.is_public=eq.true&races.web_catalog_is_live=eq.true&races.order=id.asc&race_event_editions.order=id.asc&limit=1",
      { headers: serviceRestHeaders(config), cache: "no-store", signal: AbortSignal.timeout(STATE_READ_TIMEOUT_MS) },
    );
    if (!response.ok) return null;
    const rows = (await response.json()) as Array<{ races?: unknown[] }>;
    if (!Array.isArray(rows) || !Array.isArray(rows[0]?.races)) return null;
    return rows[0].races.length === 0 ? "" : JSON.stringify(rows[0]);
  } catch {
    return null;
  }
}

/** True when the write changed the public lists, and whenever that cannot be established. */
export async function hasPublicCatalogChanged(
  config: SupabaseServiceConfig,
  eventId: string | null | undefined,
  before: string | null,
): Promise<boolean> {
  if (before === null) return true;
  return (await readPublicCatalogState(config, eventId)) !== before;
}
