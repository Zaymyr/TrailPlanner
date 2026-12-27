import { normalizeImportedWaypoints } from "./gpx/normalizeImportedWaypoints";
import { parseGpx } from "./gpx/parseGpx";

/**
 * Course data derived server-side from a catalog GPX, without any coordinate: what the planner needs
 * (distance, elevation profile, waypoint aid stations) without handing out the source file. Used by
 * `GET /api/race-catalog/[id]/course` (visitor planner) so the raw GPX stays private unless the organizer
 * allowed its download (`organizer_details.gpxDisplay.allowDownload`).
 *
 * `elevationProfile` is empty for a race without GPX (`buildCatalogCourseWithoutGpx`): the planner then spreads
 * the D+ over the distance and says that the profile is unknown.
 */
export type CatalogCourse = {
  distanceKm: number;
  elevationGainM: number;
  elevationProfile: Array<{ distanceKm: number; elevationM: number }>;
  waypointAidStations: Array<{ name: string; distanceKm: number }>;
  finishName: string | null;
};

/** Aid stations read from the GPX waypoints, as `POST /api/plans/from-catalog` stores them. */
export const mapWaypointsToAidStations = (
  points: Array<{ lat: number; lng: number; distKmCum: number }>,
  waypoints: Array<{ lat: number; lng: number; name?: string | null; desc?: string | null }>,
) =>
  normalizeImportedWaypoints(points, waypoints).aidStations.map((station) => ({
    name: station.name,
    distanceKm: station.distanceKm,
    waterRefill: true,
    solidRefill: true,
    assistanceAllowed: true,
  }));

/** Throws the `parseGpx` error when the file is not a usable GPX. */
export function buildCatalogCourseFromGpx(gpxContent: string): CatalogCourse {
  const parsed = parseGpx(gpxContent);
  const normalized =
    parsed.pointSource !== "waypoint" ? normalizeImportedWaypoints(parsed.points, parsed.waypoints) : null;

  return {
    distanceKm: parsed.stats.distanceKm,
    elevationGainM: parsed.stats.gainM,
    elevationProfile: parsed.points.map((point) => ({
      distanceKm: Number(point.distKmCum.toFixed(2)),
      elevationM: Number((point.ele ?? 0).toFixed(1)),
    })),
    waypointAidStations: (normalized?.aidStations ?? []).map((station) => ({
      name: station.name,
      distanceKm: station.distanceKm,
    })),
    finishName: normalized?.finishName || null,
  };
}

/**
 * Course of a race without GPX: its published distance and D+, no profile. `null` when one of them is unknown
 * (0 is an import placeholder), the same rule as the public tools race search (`lib/race-estimate-search.ts`).
 */
export function buildCatalogCourseWithoutGpx(race: {
  distance_km: number | null;
  elevation_gain_m: number | null;
}): CatalogCourse | null {
  const distanceKm = race.distance_km ?? 0;
  const elevationGainM = race.elevation_gain_m ?? 0;
  if (!(distanceKm > 0) || !(elevationGainM > 0)) return null;
  return { distanceKm, elevationGainM, elevationProfile: [], waypointAidStations: [], finishName: null };
}
