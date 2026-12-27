import { z } from "zod";

import { isDemoRaceEventId } from "./demo-race";
import { filterPublicRaces } from "./race-discovery";
import type { PublicRace } from "./public-races";

/** Contract of `GET /api/race-estimate/races`: races a public tool can estimate without an account. */
export const RACE_ESTIMATE_SEARCH_PATH = "/api/race-estimate/races";
export const RACE_ESTIMATE_SEARCH_MIN_LENGTH = 2;
export const RACE_ESTIMATE_SEARCH_LIMIT = 8;

const estimableRaceSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  eventName: z.string().nullable(),
  date: z.string().nullable(),
  distanceKm: z.number(),
  elevationGainM: z.number(),
  /** False for most races: without a stored GPX the planner cannot open the course. */
  hasPlannerGpx: z.boolean(),
});

export const raceEstimateSearchResponseSchema = z.object({
  races: z.array(estimableRaceSchema),
  /** Every match, so the client can invite the runner to refine a long list. */
  total: z.number(),
});

export type EstimableRace = z.infer<typeof estimableRaceSchema>;
export type RaceEstimateSearchResponse = z.infer<typeof raceEstimateSearchResponseSchema>;

/**
 * Upcoming catalogue races matching the text, soonest first. Races without a
 * distance or a D+ are left out: their time cannot be estimated.
 */
export function searchEstimableRaces(races: PublicRace[], query: string, todayIso: string): RaceEstimateSearchResponse {
  const matches = filterPublicRaces(races, { search: query, distance: "all", period: "upcoming", todayIso })
    .filter((race) => !isDemoRaceEventId(race.eventId))
    .flatMap((race) => {
      const { distanceKm, elevationGainM } = race;
      if (distanceKm === null || distanceKm <= 0 || elevationGainM === null || elevationGainM <= 0) return [];
      return [{ race, distanceKm, elevationGainM }];
    })
    .sort(
      (left, right) =>
        (left.race.date ?? "9999").localeCompare(right.race.date ?? "9999") ||
        (left.race.eventName ?? left.race.name).localeCompare(right.race.eventName ?? right.race.name, "fr") ||
        left.distanceKm - right.distanceKm,
    );

  return {
    total: matches.length,
    races: matches.slice(0, RACE_ESTIMATE_SEARCH_LIMIT).map(({ race, distanceKm, elevationGainM }) => ({
      id: race.id,
      slug: race.slug,
      name: race.name,
      eventName: race.eventName,
      date: race.date,
      distanceKm,
      elevationGainM,
      hasPlannerGpx: race.hasPlannerGpx === true,
    })),
  };
}
