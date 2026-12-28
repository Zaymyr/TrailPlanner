import { describe, expect, it } from "vitest";

import type { PublicRace } from "../../lib/public-races";
import { getWeekendOf } from "./catalog-choices";
import { getCatalogHref, getCatalogView, isCanonicalPaginationQuery, parseCatalogQuery, type CatalogSearchParams } from "./catalog-query";

const makeRace = (slug: string, overrides: Partial<PublicRace> = {}): PublicRace => ({
  id: slug,
  eventId: slug,
  editionId: slug,
  slug,
  name: slug,
  eventName: slug,
  date: "2027-05-15",
  location: null,
  locationCity: null,
  locationDepartment: null,
  locationRegion: null,
  locationCountry: "France",
  countryCode: "FR",
  regionSlug: null,
  searchTerms: [],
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

const today = "2026-12-27";
const search = (races: PublicRace[], params: CatalogSearchParams) => {
  const view = getCatalogView(races, parseCatalogQuery(params), today);
  return view.matches.flatMap(({ group }) => group.races.map((race) => race.slug));
};

describe("region choice", () => {
  const races = [
    makeRace("corse", { regionSlug: "corse" }),
    makeRace("bretagne", { regionSlug: "bretagne" }),
    makeRace("sans-code", { locationRegion: "Bretagne" }),
    makeRace("verbier", { countryCode: "CH", locationCountry: "Suisse", locationRegion: "Valais" }),
  ];

  it("adds up several regions, from their code only, and ignores unknown ones", () => {
    expect(search(races, { region: ["corse", "bretagne", "atlantide"] }).sort()).toEqual(["bretagne", "corse"]);
    expect(search(races, { region: "atlantide" })).toHaveLength(races.length);
  });

  it("groups the foreign events", () => {
    expect(search(races, { region: "etranger" })).toEqual(["verbier"]);
  });
});

describe("date choice", () => {
  const races = [
    makeRace("jeudi", { date: "2027-05-13" }),
    makeRace("vendredi", { date: "2027-05-14" }),
    makeRace("samedi", { date: "2027-05-15" }),
    makeRace("dimanche", { date: "2027-05-16" }),
    makeRace("juin", { date: "2027-06-05" }),
    makeRace("sans-date", { date: null }),
  ];

  it("maps Friday to Sunday to their Saturday, across months and years", () => {
    expect(["2027-07-30", "2027-07-31", "2027-08-01"].map(getWeekendOf)).toEqual(Array(3).fill("2027-07-31"));
    expect(getWeekendOf("2028-01-02")).toBe("2028-01-01");
    expect([getWeekendOf("2027-08-02"), getWeekendOf(null), getWeekendOf("bientôt")]).toEqual([null, null, null]);
  });

  it("keeps one weekend, or several months", () => {
    expect(search(races, { weekend: "2027-05-15" })).toEqual(["vendredi", "samedi", "dimanche"]);
    expect(search(races, { mois: ["juin-2027", "mai-2027"] })).toEqual(["jeudi", "vendredi", "samedi", "dimanche", "juin"]);
  });

  it("ignores a weekend that is not a Saturday, and lets the weekend win over the months and the period", () => {
    expect(parseCatalogQuery({ weekend: "2027-05-16" }).weekend).toBeNull();
    expect(parseCatalogQuery({ weekend: "2027-05-15", mois: "juin-2027", period: "past" })).toMatchObject({
      weekend: "2027-05-15",
      months: [],
      period: "upcoming",
    });
  });
});

describe("choices in the URL and in the form", () => {
  it("round-trips through the links of the page, which are never indexed", () => {
    const params = { region: ["corse", "bretagne"], mois: ["mai-2027", "juin-2027"], vue: "carte" };
    const query = parseCatalogQuery(params);
    const href = getCatalogHref(query, 1);

    expect(href).toBe("/courses?region=bretagne&region=corse&mois=mai-2027&mois=juin-2027&vue=carte");
    expect(getCatalogHref(parseCatalogQuery({ weekend: "2027-05-15" }), 2)).toBe("/courses?weekend=2027-05-15&page=2");
    expect(isCanonicalPaginationQuery(params, query)).toBe(false);
  });

  it("offers what has upcoming events, counted once per event, plus the current choice", () => {
    const { options } = getCatalogView(
      [
        makeRace("a-10", { eventId: "a", editionId: "a", regionSlug: "corse", date: "2027-05-15" }),
        makeRace("a-20", { eventId: "a", editionId: "a", regionSlug: "corse", date: "2027-05-16" }),
        makeRace("b", { regionSlug: "corse", date: "2027-06-05" }),
        makeRace("passee", { regionSlug: "normandie", date: "2026-11-01" }),
      ],
      parseCatalogQuery({ region: "bretagne", weekend: "2027-07-31" }),
      today,
    );

    expect(options.regions).toEqual([
      { value: "bretagne", label: "Bretagne", count: 0 },
      { value: "corse", label: "Corse", count: 2 },
    ]);
    expect(options.months).toEqual([
      { value: "mai-2027", label: "Mai 2027", count: 1 },
      { value: "juin-2027", label: "Juin 2027", count: 1 },
    ]);
    expect(options.weekends).toEqual([
      { month: "Mai 2027", options: [{ value: "2027-05-15", label: "15–16 mai", count: 1 }] },
      { month: "Juin 2027", options: [{ value: "2027-06-05", label: "5–6 juin", count: 1 }] },
      { month: "Juillet 2027", options: [{ value: "2027-07-31", label: "31 juil. – 1 août", count: 0 }] },
    ]);
  });
});
