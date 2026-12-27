import { z } from "zod";

import { getFormatLabelWithinEvent } from "../app/courses/_components/catalog-display";
import { isDemoRaceEventId } from "./demo-race";
import { filterPublicRaces, normalizeCatalogSearch } from "./race-discovery";
import type { PublicRace } from "./public-races";

/** Contract of `GET /api/race-estimate/races`: races a public tool can estimate without an account. */
export const RACE_ESTIMATE_SEARCH_PATH = "/api/race-estimate/races";
/** Formats per page: the list loads the next ones as the runner scrolls. */
export const RACE_ESTIMATE_SEARCH_PAGE_SIZE = 40;

export const estimableRaceSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  eventName: z.string().nullable(),
  date: z.string().nullable(),
  distanceKm: z.number(),
  elevationGainM: z.number(),
});

export const raceEstimateSearchResponseSchema = z.object({
  races: z.array(estimableRaceSchema),
  /** Every match, so the client knows when the list is complete. */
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

/** « ma » is the start of a word in « Trail des Maures », not in « Romagnatoise ». */
const startsAWord = (text: string, part: string) => ` ${text}`.includes(` ${part}`);

/** From this length, a text inside a word counts too (« lyon » in « SaintéLyon »). */
const INSIDE_WORD_MIN_LENGTH = 3;

const TEXT_RANK = { exactFormat: 0, startsName: 1, startsNameWord: 2, startsPlaceWord: 3, insideWord: 4 } as const;

/**
 * How well a race that matches the text answers it, best first, or null when the text is too short
 * to be found inside a word. « utmb » is the exact format of its event; « ma » starts « Marathon
 * du Mont-Blanc », then a word of « Trail des Maures », then only the city or the department.
 */
function getTextRank(race: PublicRace, normalizedQuery: string): number | null {
  if (!normalizedQuery) return TEXT_RANK.exactFormat;
  const names = [getFormatLabelWithinEvent(race.name, race.eventName), race.name, race.eventName ?? ""].map(normalizeCatalogSearch);
  if (names[0] === normalizedQuery) return TEXT_RANK.exactFormat;
  if (names.some((name) => name.startsWith(normalizedQuery))) return TEXT_RANK.startsName;

  const words = normalizedQuery.split(" ");
  const nameText = names.join(" ");
  if (words.every((word) => startsAWord(nameText, word))) return TEXT_RANK.startsNameWord;
  const allText = `${nameText} ${normalizeCatalogSearch([race.location, ...race.searchTerms].filter(Boolean).join(" "))}`;
  if (words.every((word) => startsAWord(allText, word))) return TEXT_RANK.startsPlaceWord;
  return words.some((word) => !startsAWord(allText, word) && word.length < INSIDE_WORD_MIN_LENGTH) ? null : TEXT_RANK.insideWord;
}

/**
 * One page of the catalogue races matching the text (all of them without a text). The formats of
 * an event follow each other: events by their best text match, then the upcoming ones, soonest
 * first; inside an event, the formats named like the text first (« templiers » shows the Grand Trail
 * des Templiers before the other formats), then the distance. The last edition of an event stays available until
 * its next one is published (a runner prepares it a year ahead). Races without a distance or a D+
 * cannot be estimated: left out.
 */
export function searchEstimableRaces(
  races: PublicRace[],
  query: string,
  todayIso: string,
  offset = 0,
): RaceEstimateSearchResponse {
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
      const textRank = getTextRank(race, normalizedQuery);
      if (textRank === null) return [];
      const isNamedLikeText = normalizeCatalogSearch(race.name).includes(normalizedQuery);
      return [{ race, distanceKm, elevationGainM, textRank, isNamedLikeText }];
    });

  const byEvent = new Map<string, typeof matches>();
  for (const match of matches) {
    const key = match.race.eventId ?? match.race.id;
    byEvent.set(key, [...(byEvent.get(key) ?? []), match]);
  }
  const sorted = [...byEvent.values()]
    .map((formats) => ({
      formats: formats.sort(
        (left, right) =>
          Number(right.textRank === TEXT_RANK.exactFormat) - Number(left.textRank === TEXT_RANK.exactFormat) ||
          Number(right.isNamedLikeText) - Number(left.isNamedLikeText) ||
          left.distanceKm - right.distanceKm,
      ),
      textRank: Math.min(...formats.map((format) => format.textRank)),
      isUpcoming: formats.some((format) => isUpcoming(format.race)),
      date: formats.map((format) => format.race.date ?? "9999").sort()[0],
      name: formats[0].race.eventName ?? formats[0].race.name,
    }))
    .sort(
      (left, right) =>
        left.textRank - right.textRank ||
        Number(right.isUpcoming) - Number(left.isUpcoming) ||
        left.date.localeCompare(right.date) ||
        left.name.localeCompare(right.name, "fr"),
    )
    .flatMap((event) => event.formats);

  return {
    total: sorted.length,
    races: sorted.slice(offset, offset + RACE_ESTIMATE_SEARCH_PAGE_SIZE).map(({ race, distanceKm, elevationGainM }) => ({
      id: race.id,
      slug: race.slug,
      name: race.name,
      eventName: race.eventName,
      date: race.date,
      distanceKm,
      elevationGainM,
    })),
  };
}
