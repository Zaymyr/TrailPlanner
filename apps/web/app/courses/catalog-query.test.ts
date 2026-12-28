import { describe, expect, it } from "vitest";

import type { PublicRace } from "../../lib/public-races";
import { CATALOG_GROUPS_PER_PAGE } from "../../lib/race-discovery";
import {
  getCatalogHref,
  getCatalogView,
  isCanonicalPaginationQuery,
  parseCatalogQuery,
} from "./catalog-query";

const makeRace = (index: number, overrides: Partial<PublicRace> = {}): PublicRace => ({
  id: `race-${index}`,
  eventId: `event-${index}`,
  editionId: `edition-${index}`,
  slug: `race-${index}`,
  name: `Race ${index}`,
  eventName: `Event ${index}`,
  date: "2027-01-01",
  location: "France",
  locationCity: null,
  locationDepartment: null,
  locationRegion: null,
  locationCountry: "France",
  searchTerms: ["France"],
  distanceKm: 42,
  elevationGainM: 1_000,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

describe("server-rendered race catalog query", () => {
  it("normalizes untrusted query values and bounds search text", () => {
    expect(parseCatalogQuery({ distance: "invalid", period: "invalid", page: "-4" })).toEqual({
      search: "",
      distance: "all",
      period: "upcoming",
      regions: [],
      months: [],
      weekend: null,
      location: null,
      display: "list",
      page: 1,
    });
    expect(parseCatalogQuery({ q: " x".repeat(80) }).search).toHaveLength(100);
  });

  it("paginates complete event groups without serializing the full catalog", () => {
    const races = Array.from({ length: CATALOG_GROUPS_PER_PAGE + 2 }, (_, index) => makeRace(index));
    const first = getCatalogView(races, parseCatalogQuery(), "2026-09-10");
    const second = getCatalogView(races, parseCatalogQuery({ page: "2" }), "2026-09-10");

    expect(first.matches).toHaveLength(CATALOG_GROUPS_PER_PAGE);
    expect(first.filteredRaceCount).toBe(races.length);
    expect(first.totalPages).toBe(2);
    expect(second.matches).toHaveLength(2);
    expect(second.firstRacePosition).toBe(CATALOG_GROUPS_PER_PAGE + 1);
  });

  it("preserves filters in pagination links and omits default parameters", () => {
    expect(getCatalogHref(parseCatalogQuery(), 1)).toBe("/courses");
    expect(
      getCatalogHref(parseCatalogQuery({ q: "Puy de Dôme", distance: "trail", period: "all" }), 2),
    ).toBe("/courses?q=Puy+de+D%C3%B4me&distance=trail&period=all&page=2");
  });

  it("indexes only the clean catalog URL and normalized page URLs", () => {
    expect(isCanonicalPaginationQuery({}, parseCatalogQuery())).toBe(true);
    expect(isCanonicalPaginationQuery({ page: "2" }, parseCatalogQuery({ page: "2" }))).toBe(true);
    expect(isCanonicalPaginationQuery({ page: "01" }, parseCatalogQuery({ page: "01" }))).toBe(false);
    expect(isCanonicalPaginationQuery({ page: "invalid" }, parseCatalogQuery({ page: "invalid" }))).toBe(false);
    expect(isCanonicalPaginationQuery({ tracking: "x" } as CatalogSearchParams, parseCatalogQuery())).toBe(false);
  });

  it("filters across the full data set before taking a page", () => {
    const races = Array.from({ length: 20 }, (_, index) =>
      makeRace(index, { location: index === 19 ? "Annecy" : "Lyon", searchTerms: [] }),
    );
    const view = getCatalogView(races, parseCatalogQuery({ q: "Annecy" }), "2026-09-10");

    expect(view.filteredRaceCount).toBe(1);
    expect(view.matches[0]?.group.races[0]?.id).toBe("race-19");
  });
});

describe("« near me » search", () => {
  const today = "2026-09-10";
  // Annecy, then towns at about 0, 42 (Chambéry), 108 (Lyon) and 435 km (Paris).
  const around = { lat: "45.9", lng: "6.13" };
  const at = (index: number, latitude: number | null, longitude: number | null, overrides: Partial<PublicRace> = {}) =>
    makeRace(index, { latitude, longitude, ...overrides });
  const races = [
    at(1, 48.86, 2.35),
    at(2, 45.57, 5.92),
    at(3, null, null),
    at(4, 45.9, 6.12),
    at(5, 45.76, 4.84),
  ];
  const slugs = (view: ReturnType<typeof getCatalogView>) => view.matches.map(({ group }) => group.races[0]?.slug);

  it("reads a valid location, bounds its label and falls back on the default radius", () => {
    expect(parseCatalogQuery({ ...around, rayon: "50", lieu: " Annecy " }).location)
      .toEqual({ lat: 45.9, lng: 6.13, radiusKm: 50, label: "Annecy" });
    expect(parseCatalogQuery({ ...around, rayon: "9999" }).location).toMatchObject({ radiusKm: 100, label: null });
    expect(parseCatalogQuery({ lat: "45.899247", lng: "6.129384", lieu: "x".repeat(200) }).location)
      .toEqual({ lat: 45.9, lng: 6.13, radiusKm: 100, label: "x".repeat(80) });
  });

  it.each([
    [{ lat: "45.9" }],
    [{ lat: "91", lng: "6" }],
    [{ lat: "45", lng: "181" }],
    [{ lat: "NaN", lng: "6" }],
    [{ lat: "1e1", lng: "6" }],
    [{ lat: "", lng: "" }],
    [{ lieu: "Annecy" }],
  ])("ignores the unusable location %j", (params) => {
    expect(parseCatalogQuery(params).location).toBeNull();
  });

  it("keeps the events inside the radius, nearest first, and counts those without a position", () => {
    const view = getCatalogView(races, parseCatalogQuery(around), today);

    expect(slugs(view)).toEqual(["race-4", "race-2"]);
    expect(view.matches[1]?.distanceKm).toBeCloseTo(40, 0);
    expect(view).toMatchObject({ filteredRaceCount: 2, eventGroupCount: 2, unlocatedCount: 1, totalPages: 1 });
    expect(slugs(getCatalogView(races, parseCatalogQuery({ ...around, rayon: "200" }), today))).toEqual(["race-4", "race-2", "race-5"]);
  });

  it("combines with the other filters, and only counts missing positions among the matching events", () => {
    const mixed = [...races, at(6, 45.9, 6.1, { distanceKm: 12 }), at(7, null, null, { distanceKm: 12 })];
    const view = getCatalogView(mixed, parseCatalogQuery({ ...around, distance: "short" }), today);

    expect(slugs(view)).toEqual(["race-6"]);
    expect(view.unlocatedCount).toBe(1);
  });

  it("leaves a search without location untouched", () => {
    const view = getCatalogView(races, parseCatalogQuery(), today);

    expect(slugs(view)).toEqual(["race-1", "race-2", "race-3", "race-4", "race-5"]);
    expect(view.matches.every(({ distanceKm }) => distanceKm === null)).toBe(true);
    expect(view.unlocatedCount).toBe(0);
  });

  it("keeps the location in the links and never indexes it", () => {
    const params = { ...around, rayon: "50", lieu: "Annecy" };
    expect(getCatalogHref(parseCatalogQuery(params), 2)).toBe("/courses?lieu=Annecy&lat=45.9&lng=6.13&rayon=50&page=2");
    expect(getCatalogHref(parseCatalogQuery(around), 1)).toBe("/courses?lat=45.9&lng=6.13");
    expect(isCanonicalPaginationQuery(params, parseCatalogQuery(params))).toBe(false);
    expect(isCanonicalPaginationQuery({ lieu: "Annecy" }, parseCatalogQuery({ lieu: "Annecy" }))).toBe(false);
  });
});

describe("map view", () => {
  const today = "2026-09-10";
  const races = Array.from({ length: CATALOG_GROUPS_PER_PAGE + 3 }, (_, index) =>
    makeRace(index, { date: `2027-01-${String(index + 1).padStart(2, "0")}`, ...(index ? { latitude: 45 + index / 10, longitude: 6 } : {}) }));

  it("shows every located event at once, in the calendar order, and counts the others", () => {
    const view = getCatalogView(races, parseCatalogQuery({ vue: "carte", page: "2" }), today);

    expect(view).toMatchObject({ display: "map", page: 1, totalPages: 1, unlocatedCount: 1, eventGroupCount: races.length - 1 });
    expect(view.matches.map(({ group }) => group.races[0]?.slug)).toEqual(races.slice(1).map(({ slug }) => slug));
  });

  it("finds the same events as the list, apart from those without a position", () => {
    const params = { q: "race", distance: "trail", lat: "45.5", lng: "6", rayon: "25" };
    const list = getCatalogView(races, parseCatalogQuery(params), today);
    const map = getCatalogView(races, parseCatalogQuery({ ...params, vue: "carte" }), today);

    expect(map.filteredRaceCount).toBeGreaterThan(0);
    expect(map.filteredRaceCount).toBe(list.filteredRaceCount);
    expect(map.unlocatedCount).toBe(list.unlocatedCount);
  });

  it("keeps the filters in its link and is never indexed", () => {
    const params = { q: "ultra", vue: "carte" };
    expect(getCatalogHref(parseCatalogQuery(params), 1)).toBe("/courses?q=ultra&vue=carte");
    expect(isCanonicalPaginationQuery({ vue: "carte" }, parseCatalogQuery({ vue: "carte" }))).toBe(false);
    expect(parseCatalogQuery({ vue: "satellite" }).display).toBe("list");
  });
});
