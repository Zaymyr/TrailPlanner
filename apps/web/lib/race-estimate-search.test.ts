import { describe, expect, it } from "vitest";

import { DEMO_EVENT_ID } from "./demo-race";
import type { PublicRace } from "./public-races";
import { RACE_ESTIMATE_SEARCH_LIMIT, raceEstimateSearchResponseSchema, searchEstimableRaces } from "./race-estimate-search";

const TODAY = "2026-12-27";

const race = (overrides: Partial<PublicRace>): PublicRace => ({
  id: "race",
  eventId: "event",
  editionId: null,
  eventEditionSlug: null,
  slug: "trail-des-maures-50-km",
  name: "50 km",
  eventName: "Trail des Maures",
  date: "2027-05-01",
  location: "Collobrières, Var",
  locationCity: null,
  locationDepartment: null,
  locationRegion: null,
  locationCountry: null,
  searchTerms: [],
  distanceKm: 50,
  elevationGainM: 2500,
  hasPlannerGpx: false,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

describe("searchEstimableRaces", () => {
  it("finds a race without a GPX by event name, city or accent-free text", () => {
    for (const query of ["maures", "collobrieres", "Trail des Maures 50"]) {
      const response = searchEstimableRaces([race({})], query, TODAY);
      expect(response.races.map((item) => item.id)).toEqual(["race"]);
      expect(response.races[0].hasPlannerGpx).toBe(false);
      expect(raceEstimateSearchResponseSchema.safeParse(response).success).toBe(true);
    }
  });

  it("leaves out races that cannot be estimated, old editions and the demo", () => {
    const races = [
      race({ id: "no-gain", elevationGainM: null }),
      race({ id: "zero-gain", elevationGainM: 0 }),
      race({ id: "no-distance", distanceKm: null }),
      race({ id: "old", date: "2025-11-30" }),
      race({ id: "demo", eventId: DEMO_EVENT_ID }),
    ];
    expect(searchEstimableRaces(races, "maures", TODAY)).toEqual({ races: [], total: 0 });
  });

  it("offers the last edition only while the event has no upcoming one", () => {
    const last = race({ id: "last", date: "2026-10-18" });
    const other = race({ id: "other-event", eventId: "other", date: "2027-06-01" });
    expect(searchEstimableRaces([last, other], "maures", TODAY).races.map((item) => item.id)).toEqual(["other-event", "last"]);

    const next = race({ id: "next", date: "2027-10-17" });
    expect(searchEstimableRaces([last, next], "maures", TODAY).races.map((item) => item.id)).toEqual(["next"]);
  });

  it("lists the soonest races first and reports how many were found", () => {
    const races = Array.from({ length: RACE_ESTIMATE_SEARCH_LIMIT + 3 }, (_, index) =>
      race({ id: `race-${index}`, date: `2027-06-${String(20 - index).padStart(2, "0")}` }),
    );
    const response = searchEstimableRaces(races, "maures", TODAY);
    expect(response.total).toBe(RACE_ESTIMATE_SEARCH_LIMIT + 3);
    expect(response.races).toHaveLength(RACE_ESTIMATE_SEARCH_LIMIT);
    expect(response.races[0].id).toBe(`race-${RACE_ESTIMATE_SEARCH_LIMIT + 2}`);
  });
});
