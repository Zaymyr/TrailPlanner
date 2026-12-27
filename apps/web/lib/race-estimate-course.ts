import type { QuickEstimateCourse } from "../app/(planner)/race-planner/utils/quick-estimate";
import type { PublicRaceDetail } from "./public-race-detail";

export type EstimatedRace = Pick<
  PublicRaceDetail,
  "distanceKm" | "elevationGainM" | "elevationLossM" | "routePreview" | "aidStations"
>;

/** Course read by the time estimate, the same for the race page and the public tools. Server only: it holds the profile. */
export function toQuickEstimateCourse(race: EstimatedRace): QuickEstimateCourse {
  return {
    distanceKm: race.distanceKm,
    elevationGainM: race.elevationGainM,
    elevationLossM: race.elevationLossM ?? race.routePreview?.stats.lossM ?? null,
    points: race.routePreview?.points ?? null,
    aidStations: race.aidStations.map((station) => ({ name: station.name, distanceKm: station.distanceKm })),
  };
}
