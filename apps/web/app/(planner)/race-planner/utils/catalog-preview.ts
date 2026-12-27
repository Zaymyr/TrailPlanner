import type { CatalogCourse } from "../../../../lib/race-gpx-course";
import type { ParsedGpx } from "./gpx-standard";
import { dedupeAidStations, sanitizeElevationProfile } from "./plan-sanitizers";
import type { AidStation, ElevationPoint } from "../types";

/** Row returned by `GET /api/race-catalog/[id]/aid-stations` (public catalog aid stations). */
export type CatalogAidStationRow = {
  id?: string;
  name: string;
  km: number;
  water_available?: boolean | null;
  solid_available?: boolean | null;
  assistance_allowed?: boolean | null;
  order_index?: number | null;
};

/** Positive elevation sum along a profile, in metres. */
export function elevationGainFromProfile(profile: ElevationPoint[]): number {
  let gain = 0;
  for (let index = 1; index < profile.length; index += 1) {
    const delta = profile[index].elevationM - profile[index - 1].elevationM;
    if (Number.isFinite(delta) && delta > 0) gain += delta;
  }
  return Math.round(gain);
}

/**
 * Aid stations of a catalog race for the local (visitor) plan, mapped like `POST /api/plans/from-catalog`
 * does for an account: ordered, without the finish, inside the course distance.
 */
export function mapCatalogAidStations(rows: CatalogAidStationRow[], raceDistanceKm: number): AidStation[] {
  return [...rows]
    .filter((row) => Number.isFinite(row.km) && row.km > 0 && (!(raceDistanceKm > 0) || row.km < raceDistanceKm))
    .sort((left, right) => (left.order_index ?? 0) - (right.order_index ?? 0) || left.km - right.km)
    .map((row) => ({
      name: row.name,
      distanceKm: row.km,
      ...(row.id ? { sourceAidStationId: row.id } : {}),
      waterRefill: row.water_available !== false,
      solidRefill: row.solid_available !== false,
      assistanceAllowed: row.assistance_allowed !== false,
    }));
}

/**
 * D+ shown in the visitor preview: the catalog value the quick estimate used, else the GPX profile gain,
 * else the planner default. Never the planner default when the race has a real profile.
 */
export function resolvePreviewElevationGain(
  catalogElevationGainM: number | null | undefined,
  profile: ElevationPoint[],
  fallback: number,
): number {
  if (typeof catalogElevationGainM === "number" && Number.isFinite(catalogElevationGainM) && catalogElevationGainM >= 0) {
    return Math.round(catalogElevationGainM);
  }
  if (profile.length > 1) return elevationGainFromProfile(profile);
  return fallback;
}

/**
 * Planner shape of the server-parsed catalog course (`GET /api/race-catalog/[id]/course`): same aid stations
 * (waypoints + finish) and elevation profile as the former client-side parse of the raw GPX, without coordinates.
 */
export const catalogCourseToParsedGpx = (course: CatalogCourse, defaultFinishName: string): ParsedGpx => {
  const distanceKm = Number(course.distanceKm.toFixed(1));
  return {
    distanceKm,
    aidStations: dedupeAidStations([
      ...course.waypointAidStations.map((station) => ({ name: station.name, distanceKm: station.distanceKm })),
      { name: course.finishName || defaultFinishName, distanceKm, waterRefill: true },
    ]),
    elevationProfile: sanitizeElevationProfile(course.elevationProfile),
  };
};

/**
 * Aid stations to keep when the runner imports their own GPX over a catalog race that had no profile: the catalog
 * stations, inside the imported distance. `null` when the file brings its own stations or none came from the catalog.
 */
export function keepCatalogAidStationsOnGpxImport(current: AidStation[] | undefined, imported: ParsedGpx): AidStation[] | null {
  const finishKm = imported.distanceKm;
  const hasImportedStations = imported.aidStations.some((station) => station.distanceKm < finishKm);
  if (hasImportedStations || !current?.some((station) => station.sourceAidStationId)) return null;
  const kept = current.filter((station) => station.distanceKm < finishKm);
  return kept.length > 0 ? kept : null;
}
