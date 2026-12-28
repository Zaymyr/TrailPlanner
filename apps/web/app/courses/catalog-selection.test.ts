import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicRace } from "../../lib/public-races";
import { getOtherRacesLinks } from "./_components/OtherRaces";
import { CatalogPage } from "./_components/CatalogPage";
import { parseCatalogQuery, type CatalogSearchParams } from "./catalog-query";
import { buildLandingMetadata, getCatalogSelection, loadLandingPage } from "./catalog-selection";

const TODAY = "2026-12-28";
const catalogue = vi.hoisted(() => ({ races: [] as unknown[] }));

vi.mock("server-only", () => ({}));
vi.mock("../../lib/public-races", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/public-races")>()),
  getPublicRaces: async () => catalogue.races,
}));
// The components rely on Next's automatic JSX runtime; the test transform needs React in scope.
vi.hoisted(async () => {
  (globalThis as { React?: unknown }).React = await import("react");
});

const makeRace = (id: string, overrides: Partial<PublicRace> = {}): PublicRace => ({
  id,
  eventId: `event-${id}`,
  editionId: `edition-${id}`,
  eventSlug: `event-${id}`,
  slug: id,
  name: `Format ${id}`,
  eventName: `Trail ${id}`,
  date: "2027-05-15",
  location: "Guerlédan",
  locationCity: "Guerlédan",
  locationDepartment: null,
  locationRegion: null,
  locationCountry: "France",
  countryCode: "FR",
  regionSlug: "bretagne",
  latitude: 48.2,
  longitude: -3.02,
  searchTerms: [],
  distanceKm: 25,
  elevationGainM: 500,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

const brittany = Array.from({ length: 14 }, (_, index) => makeRace(`bzh-${index}`));
const corsica = Array.from({ length: 4 }, (_, index) => makeRace(`corse-${index}`, { regionSlug: "corse", date: "2027-06-05" }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${TODAY}T09:00:00Z`) });
  catalogue.races = [...brittany, ...corsica];
  return () => vi.useRealTimers();
});

describe("the page a search is about", () => {
  const select = (params: CatalogSearchParams, raceCount = 20) => getCatalogSelection(parseCatalogQuery(params), raceCount);

  it("recognises one region, one month or one distance, on the list and on the map", () => {
    expect(select({ region: "bretagne" })).toMatchObject({ path: "/courses/regions/bretagne", heading: "Courses de trail en Bretagne" });
    expect(select({ region: "bretagne", vue: "carte" })?.path).toBe("/courses/regions/bretagne");
    expect(select({ mois: "mai-2027" })).toMatchObject({ path: "/courses/mois/mai-2027", label: "Mai 2027" });
    expect(select({ distance: "ultra" })?.path).toBe("/courses/distances/ultra-trail");
  });

  it("is null for a wider or a narrower search, and where no page exists", () => {
    expect(select({})).toBeNull();
    expect(select({ region: ["bretagne", "corse"] })).toBeNull();
    expect(select({ region: "bretagne", mois: "mai-2027" })).toBeNull();
    expect(select({ region: "bretagne", weekend: "2027-05-15" })).toBeNull();
    expect(select({ region: "bretagne", q: "lac" })).toBeNull();
    expect(select({ region: "bretagne", period: "past" })).toBeNull();
    expect(select({ region: "bretagne", lat: "48", lng: "-3" })).toBeNull();
    expect(select({ region: "etranger" })).toBeNull();
    expect(select({ region: "bretagne" }, 4)).toBeNull();
  });
});

describe("landing pages", () => {
  it("lists dated upcoming formats, page by page", async () => {
    catalogue.races = [...brittany, makeRace("past", { date: "2026-01-01" }), makeRace("undated", { date: null })];
    const first = await loadLandingPage({ region: "bretagne" }, undefined);
    const second = await loadLandingPage({ region: "bretagne" }, ["page", "2"]);
    expect(first?.view).toMatchObject({ filteredRaceCount: 14, totalPages: 2, page: 1 });
    expect(second?.view.matches).toHaveLength(2);
    expect(second?.view.firstRacePosition).toBe(13);
    expect(buildLandingMetadata(second)).toMatchObject({
      title: "Trail en Bretagne : calendrier des courses – page 2",
      alternates: { canonical: "/courses/regions/bretagne/page/2" },
    });
  });

  it("does not exist for an unknown value, under five formats or out of range", async () => {
    expect(await loadLandingPage({ region: "inconnue" }, undefined)).toBeNull();
    expect(await loadLandingPage({ region: "etranger" }, undefined)).toBeNull();
    expect(await loadLandingPage({ region: "corse" }, undefined)).toBeNull();
    expect(await loadLandingPage({ distance: undefined }, undefined)).toBeNull();
    expect(await loadLandingPage({ region: "bretagne" }, ["page", "3"])).toBeNull();
    expect(await loadLandingPage({ region: "bretagne" }, ["page", "1"])).toBeNull();
    expect(buildLandingMetadata(null).robots).toEqual({ index: false, follow: false });
  });

  it("offers the search of /courses, already set, with the map one tap away", async () => {
    const landing = await loadLandingPage({ region: "bretagne" }, undefined);
    const html = renderToStaticMarkup(createElement(CatalogPage, landing!));
    expect(html).toContain('<form action="/courses" method="get" role="search"');
    expect(html).toMatch(/<input[^>]*name="region"[^>]*checked=""[^>]*value="bretagne"/);
    expect(html).toContain('href="/courses?region=bretagne&amp;vue=carte"');
    // The list itself stays on the indexable page.
    expect(html).toContain('href="/courses/regions/bretagne/page/2"');
    expect(html).toMatch(/aria-current="page"[^>]*href="\/courses\/regions\/bretagne"/);
    expect(html).toContain('href="/courses/mois/mai-2027"');
    expect(html).toContain('"@type":"BreadcrumbList"');
  });
});

describe("ways back into the catalogue", () => {
  it("links the region, the month and the surroundings of a course", () => {
    expect(getOtherRacesLinks(brittany[0], brittany, TODAY)).toEqual([
      { href: "/courses/regions/bretagne", label: "Trails en Bretagne", count: 14 },
      { href: "/courses/mois/mai-2027", label: "Trails en mai 2027", count: 14 },
      { href: "/courses?lieu=Guerl%C3%A9dan&lat=48.2&lng=-3.02&vue=carte", label: "À moins de 100 km, sur la carte", count: null },
    ]);
  });

  it("leaves out the pages that do not exist and an unknown position", () => {
    expect(getOtherRacesLinks({ ...corsica[0], latitude: null }, corsica, TODAY)).toEqual([]);
  });
});
