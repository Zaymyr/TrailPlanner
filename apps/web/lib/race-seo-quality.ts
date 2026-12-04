import type { PublicRace } from "./public-races";

type RaceSeoFacts = Pick<PublicRace, "elevationGainM" | "hasAidStations" | "hasRoute">;

/**
 * A "thin" catalogue race only carries a name, a date, a distance and a place:
 * no D+ (so no time estimate), no GPX trace and no aid stations. It stays
 * listed and reachable on the web catalogue, but its course page is noindex
 * and left out of the sitemap until the organizer data fills in.
 */
export const isThinRace = (race: RaceSeoFacts) =>
  (race.elevationGainM === null || race.elevationGainM <= 0) && race.hasRoute !== true && race.hasAidStations !== true;
