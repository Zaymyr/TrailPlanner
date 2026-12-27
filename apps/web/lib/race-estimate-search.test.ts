import { describe, expect, it } from "vitest";

import { DEMO_EVENT_ID } from "./demo-race";
import type { PublicRace } from "./public-races";
import { RACE_ESTIMATE_SEARCH_PAGE_SIZE, raceEstimateSearchResponseSchema, searchEstimableRaces } from "./race-estimate-search";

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

  it("puts the format named like the text before the other formats of the event", () => {
    const templiers = { eventId: "templiers", eventName: "HOKA Les Templiers" };
    const utmb = { eventId: "utmb", eventName: "HOKA UTMB Mont-Blanc" };
    const races = [
      race({ ...templiers, id: "kd-trail", name: "KD Trail", date: "2026-10-17" }),
      race({ ...templiers, id: "grand-trail", name: "Grand Trail des Templiers", date: "2026-10-18" }),
      race({ id: "vietnam", eventId: "vietnam", eventName: "Highlands Trail by UTMB", name: "Highlands Trail by UTMB - 10K", date: "2027-01-09" }),
      race({ ...utmb, id: "occ", name: "HOKA UTMB Mont-Blanc - OCC", date: "2027-08-28" }),
      race({ ...utmb, id: "utmb", name: "HOKA UTMB Mont-Blanc - UTMB", date: "2027-08-27" }),
      race({ id: "occitanie", eventId: "occitanie", name: "30 km", searchTerms: ["Occitanie"], date: "2027-02-01" }),
    ];
    const idsFor = (query: string) => searchEstimableRaces(races, query, TODAY).races.map((item) => item.id);
    expect(idsFor("templiers")).toEqual(["grand-trail", "kd-trail"]);
    // The formats of an event stay together: UTMB and OCC, then the other event.
    expect(idsFor("UTMB")).toEqual(["utmb", "occ", "vietnam"]);
    expect(idsFor("occ")).toEqual(["occ", "occitanie"]);
  });

  it("filters from the first letter: names first, then places, and inside a word from three letters", () => {
    const races = [
      race({ id: "romagnatoise", eventId: "romagnatoise", eventName: "La Romagnatoise", location: "Romagnat", date: "2027-01-30" }),
      race({ id: "place", eventId: "place", eventName: "Trail du Lac", location: "Mareuil", date: "2027-02-01" }),
      race({ id: "maures", eventId: "maures", date: "2027-05-01" }),
      race({ id: "marathon", eventId: "marathon", eventName: "Marathon du Mont-Blanc", location: "Chamonix", date: "2027-06-27" }),
      race({ id: "saintelyon", eventId: "saintelyon", eventName: "SaintéLyon", location: "Saint-Étienne", date: "2027-11-28" }),
    ];
    const idsFor = (query: string) => searchEstimableRaces(races, query, TODAY).races.map((item) => item.id);
    expect(idsFor("ma")).toEqual(["marathon", "maures", "place"]);
    expect(idsFor("m")).toEqual(["marathon", "maures", "place"]);
    expect(idsFor("magna")).toEqual(["romagnatoise"]);
    expect(idsFor("lyon")).toEqual(["saintelyon"]);
  });

  it("lists every race without a text, the formats of an event by distance", () => {
    const races = [
      race({ id: "later", eventId: "later", date: "2027-08-01" }),
      race({ id: "long", distanceKm: 50, date: "2027-05-01" }),
      race({ id: "short", distanceKm: 12, name: "12 km", date: "2027-05-02" }),
    ];
    expect(searchEstimableRaces(races, "", TODAY).races.map((item) => item.id)).toEqual(["short", "long", "later"]);
  });

  it("reads the soonest races first, page by page", () => {
    const count = RACE_ESTIMATE_SEARCH_PAGE_SIZE + 3;
    const races = Array.from({ length: count }, (_, index) =>
      race({ id: `race-${index}`, eventId: `event-${index}`, date: new Date(Date.UTC(2027, 5, count - index)).toISOString() }),
    );
    const first = searchEstimableRaces(races, "maures", TODAY);
    expect(first.total).toBe(count);
    expect(first.races).toHaveLength(RACE_ESTIMATE_SEARCH_PAGE_SIZE);
    expect(first.races[0].id).toBe(`race-${count - 1}`);

    const second = searchEstimableRaces(races, "maures", TODAY, RACE_ESTIMATE_SEARCH_PAGE_SIZE);
    expect(second.races.map((item) => item.id)).toEqual(["race-2", "race-1", "race-0"]);
  });
});
