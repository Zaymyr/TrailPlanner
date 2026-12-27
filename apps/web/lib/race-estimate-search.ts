import { z } from "zod";

import { getFormatLabelWithinEvent } from "../app/courses/_components/catalog-display";
import { isDemoRaceEventId } from "./demo-race";
import { filterPublicRaces, normalizeCatalogSearch } from "./race-discovery";
import type { PublicRace } from "./public-races";

/** Contract of `GET /api/race-estimate/races`: races a public tool can estimate without an account. */
export const RACE_ESTIMATE_SEARCH_PATH = "/api/race-estimate/races";
export const RACE_ESTIMATE_SEARCH_MIN_LENGTH = 2;
export const RACE_ESTIMATE_SEARCH_LIMIT = 20;

export const estimableRaceSchema = z.object({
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

/** How long a past edition stays available when the event has no next edition in the catalogue yet. */
const PAST_EDITION_MONTHS = 12;

const minusMonths = (isoDate: string, months: number) => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 10);
};

/**
 * How well the format itself answers the text: 0 for its exact name in its event (« utmb »,
 * « occ »), 1 when its name contains the text, 2 when only the event or the place does.
 * A big event has 20 formats or more: « templiers » must show the Grand Trail des Templiers.
 */
const getNameRank = (race: PublicRace, normalizedQuery: string) => {
  if (normalizeCatalogSearch(getFormatLabelWithinEvent(race.name, race.eventName)) === normalizedQuery) return 0;
  return normalizeCatalogSearch(race.name).includes(normalizedQuery) ? 1 : 2;
};

/**
 * Catalogue races matching the text, best name match first, then the upcoming ones, soonest
 * first. The last edition of an event stays available until its next one is published (a runner
 * prepares it a year ahead). Races without a distance or a D+ cannot be estimated: left out.
 */
export function searchEstimableRaces(races: PublicRace[], query: string, todayIso: string): RaceEstimateSearchResponse {
  const isUpcoming = (race: PublicRace) => race.date === null || race.date.slice(0, 10) >= todayIso;
  const upcomingEventIds = new Set(races.filter((race) => race.eventId && isUpcoming(race)).map((race) => race.eventId));
  const oldestPastDate = minusMonths(todayIso, PAST_EDITION_MONTHS);
  const normalizedQuery = normalizeCatalogSearch(query);

  const matches = filterPublicRaces(races, { search: query, distance: "all", period: "all", todayIso })
    .filter((race) => !isDemoRaceEventId(race.eventId))
    .filter((race) =>
      isUpcoming(race) || (!upcomingEventIds.has(race.eventId) && race.date !== null && race.date.slice(0, 10) >= oldestPastDate))
    .flatMap((race) => {
      const { distanceKm, elevationGainM } = race;
      if (distanceKm === null || distanceKm <= 0 || elevationGainM === null || elevationGainM <= 0) return [];
      return [{ race, distanceKm, elevationGainM, nameRank: getNameRank(race, normalizedQuery) }];
    })
    .sort(
      (left, right) =>
        left.nameRank - right.nameRank ||
        Number(isUpcoming(right.race)) - Number(isUpcoming(left.race)) ||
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
