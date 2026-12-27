import "server-only";

import { z } from "zod";

import { invalidatePublicRaceCache } from "./public-race-cache";
import type { SupabaseServiceConfig } from "./supabase";
import { readAllRowsById, pagedReadParams } from "./supabase-paged-read";

/**
 * Fills the missing normalized geography of French `race_events` (commune centre and INSEE codes)
 * from the official register geo.api.gouv.fr. Rules: docs/05-integrations/geocoding.md.
 *
 * It never guesses: a commune is accepted only when its name matches exactly (accents, case and
 * punctuation aside) one single commune of the named department.
 */

const GEO_API_URL = "https://geo.api.gouv.fr";
const FETCH_TIMEOUT_MS = 15_000;
const UPDATE_BATCH_SIZE = 10;

const eventSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  location: z.string().nullable(),
  location_city: z.string().nullable(),
  location_city_code: z.string().nullable(),
  location_department: z.string().nullable(),
  location_department_code: z.string().nullable(),
  location_region: z.string().nullable(),
  location_region_code: z.string().nullable(),
  location_country: z.string().nullable(),
  location_country_code: z.string().nullable(),
});
export type EventToLocate = z.infer<typeof eventSchema>;

const administrativeAreaSchema = z.object({ nom: z.string().min(1), code: z.string().min(1) });
export type Department = z.infer<typeof administrativeAreaSchema>;

const communeSchema = administrativeAreaSchema.extend({
  centre: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  departement: administrativeAreaSchema,
  region: administrativeAreaSchema,
});
export type Commune = z.infer<typeof communeSchema>;

/** The commune to look for: a name inside one department. */
export type CommuneTarget = { city: string; cityCode: string | null; departmentCode: string };

export type UnresolvedReason = "no_exact_locality" | "no_exact_commune" | "department_unavailable" | "update_failed";

export type EventGeographyResult = {
  scanned: number;
  updated: number;
  skipped: number;
  unresolved: Array<{ id: string; name: string; location: string | null; reason: UnresolvedReason }>;
};

export const normalizePlaceName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}+/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const findDepartment = (departments: Department[], name: string) => {
  const normalized = normalizePlaceName(name);
  return departments.find((department) => normalizePlaceName(department.nom) === normalized) ?? null;
};

/** Department of a postcode, or null for Corsica (20xxx covers 2A and 2B) and unknown prefixes. */
const departmentCodeOfPostcode = (postcode: string, departments: Department[]) => {
  const code = postcode.startsWith("97") ? postcode.slice(0, 3) : postcode.slice(0, 2);
  return departments.some((department) => department.code === code) ? code : null;
};

/**
 * Reads the commune named by an event. Curated city and department first. Otherwise only two
 * explicit label shapes ending with « France »: « …, 58370 Glux-en-Glenne, France » and
 * « Commune, Département[, Région], France ». Anything else stays unresolved.
 */
export const getCommuneTarget = (event: EventToLocate, departments: Department[]): CommuneTarget | null => {
  if (event.location_country_code && event.location_country_code !== "FR") return null;

  if (event.location_country_code === "FR" && event.location_city) {
    const departmentCode =
      event.location_department_code ??
      (event.location_department ? findDepartment(departments, event.location_department)?.code : null);
    return departmentCode
      ? { city: event.location_city, cityCode: event.location_city_code, departmentCode }
      : null;
  }

  const segments = (event.location ?? "").split(",").map((segment) => segment.trim()).filter(Boolean);
  if (segments.length < 2 || normalizePlaceName(segments.at(-1) ?? "") !== "france") return null;

  const postal = segments.map((segment) => /^(\d{5})\s+(.+)$/.exec(segment)).filter((match) => match !== null);
  if (postal.length > 0) {
    if (postal.length > 1) return null;
    const [, postcode, city] = postal[0];
    const departmentCode = departmentCodeOfPostcode(postcode, departments);
    return departmentCode ? { city, cityCode: null, departmentCode } : null;
  }

  const department = segments.length > 2 ? findDepartment(departments, segments[1]) : null;
  return department ? { city: segments[0], cityCode: null, departmentCode: department.code } : null;
};

/**
 * The only commune matching the target, or null when there is none or more than one. The name always
 * decides: some stored `location_city_code` values are postcodes, and a postcode can be the INSEE
 * code of another commune. A stored code only separates two communes of the same name.
 */
export const matchCommune = (target: CommuneTarget, communes: Commune[]): Commune | null => {
  const name = normalizePlaceName(target.city);
  const matches = communes.filter((commune) => normalizePlaceName(commune.nom) === name);
  if (matches.length === 1) return matches[0];
  return matches.find((commune) => commune.code === target.cityCode) ?? null;
};

/**
 * Coordinates and INSEE commune code, plus the normalized fields still empty. Curated names are never
 * replaced; the commune code is, because the exact match proves it (and corrects stored postcodes).
 */
export const buildGeographyPatch = (event: EventToLocate, commune: Commune) => {
  const [longitude, latitude] = commune.centre.coordinates;
  return {
    location_latitude: latitude,
    location_longitude: longitude,
    location_city: event.location_city ?? commune.nom,
    location_city_code: commune.code,
    location_department: event.location_department ?? commune.departement.nom,
    location_department_code: event.location_department_code ?? commune.departement.code,
    location_region: event.location_region ?? commune.region.nom,
    location_region_code: event.location_region_code ?? commune.region.code,
    location_country: event.location_country ?? "France",
    location_country_code: event.location_country_code ?? "FR",
  };
};

/** Communes of a department. A commune without a centre is dropped, it cannot locate an event. */
const parseCommunes = (rows: unknown[]) => {
  const communes = rows.flatMap((row) => {
    const parsed = communeSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  if (!communes.length) throw new Error("geo.api.gouv.fr returned no usable commune");
  return communes;
};

const fetchGeoApi = async <T>(path: string, schema: z.ZodType<T>): Promise<T> => {
  const response = await fetch(`${GEO_API_URL}${path}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`geo.api.gouv.fr responded ${response.status}`);
  return schema.parse(await response.json());
};

const serviceHeaders = (config: SupabaseServiceConfig) => ({
  apikey: config.supabaseServiceRoleKey,
  Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
});

const readEventsToLocate = (config: SupabaseServiceConfig) =>
  readAllRowsById(async (afterId) => {
    const select = Object.keys(eventSchema.shape).join(",");
    const response = await fetch(
      `${config.supabaseUrl}/rest/v1/race_events?select=${select}&location_latitude=is.null` +
        `&or=(location_country_code.is.null,location_country_code.eq.FR)&${pagedReadParams(afterId)}`,
      { headers: serviceHeaders(config), cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) },
    );
    if (!response.ok) throw new Error(`Unable to read events without coordinates (${response.status})`);
    return z.array(eventSchema).parse(await response.json());
  });

/**
 * Writes one event. The filters re-check the values that were read, so a location edited or filled
 * in the meantime is left alone (no row returned).
 */
const updateEvent = async (config: SupabaseServiceConfig, event: EventToLocate, commune: Commune) => {
  const params = new URLSearchParams({ id: `eq.${event.id}`, location_latitude: "is.null", select: "id" });
  const unchanged = (column: "location" | "location_city") => {
    const value = event[column];
    params.set(column, value === null ? "is.null" : `eq.${value}`);
  };
  unchanged("location");
  unchanged("location_city");

  const response = await fetch(`${config.supabaseUrl}/rest/v1/race_events?${params}`, {
    method: "PATCH",
    headers: { ...serviceHeaders(config), "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(buildGeographyPatch(event, commune)),
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Unable to update event geography (${response.status})`);
  return z.array(z.object({ id: z.string() })).parse(await response.json()).length > 0;
};

export async function fillMissingEventGeography(config: SupabaseServiceConfig): Promise<EventGeographyResult> {
  const events = await readEventsToLocate(config);
  const result: EventGeographyResult = { scanned: events.length, updated: 0, skipped: 0, unresolved: [] };
  if (!events.length) return result;

  const departments = await fetchGeoApi("/departements?fields=nom,code", z.array(administrativeAreaSchema));
  const reject = (event: EventToLocate, reason: UnresolvedReason) =>
    result.unresolved.push({ id: event.id, name: event.name, location: event.location, reason });

  const byDepartment = new Map<string, Array<{ event: EventToLocate; target: CommuneTarget }>>();
  for (const event of events) {
    const target = getCommuneTarget(event, departments);
    if (!target) {
      reject(event, "no_exact_locality");
      continue;
    }
    byDepartment.set(target.departmentCode, [...(byDepartment.get(target.departmentCode) ?? []), { event, target }]);
  }

  // One request per department, one after the other: the public register is free and rate limited.
  for (const [departmentCode, entries] of byDepartment) {
    let communes: Commune[];
    try {
      communes = parseCommunes(
        await fetchGeoApi(
          `/departements/${encodeURIComponent(departmentCode)}/communes?fields=nom,code,centre,departement,region`,
          z.array(z.unknown()),
        ),
      );
    } catch (error) {
      console.error("Unable to read the communes of a department", departmentCode, error instanceof Error ? error.message : error);
      entries.forEach(({ event }) => reject(event, "department_unavailable"));
      continue;
    }

    for (let index = 0; index < entries.length; index += UPDATE_BATCH_SIZE) {
      await Promise.all(
        entries.slice(index, index + UPDATE_BATCH_SIZE).map(async ({ event, target }) => {
          const commune = matchCommune(target, communes);
          if (!commune) {
            reject(event, "no_exact_commune");
            return;
          }
          try {
            if (await updateEvent(config, event, commune)) result.updated += 1;
            else result.skipped += 1;
          } catch (error) {
            console.error("Unable to update event geography", event.id, error instanceof Error ? error.message : error);
            reject(event, "update_failed");
          }
        }),
      );
    }
  }

  if (result.updated) invalidatePublicRaceCache();
  return result;
}
