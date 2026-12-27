import { describe, expect, it } from "vitest";

import {
  ITRA_LEVELS,
  formatItraRange,
  getClimbRatePercentiles,
  getClimbRateRank,
  getItraLevel,
  getKmEffort,
  getReferenceCourses,
  getSameDistanceContrast,
} from "./km-effort";
import type { PublicRace } from "./public-races";

const race = (overrides: Partial<PublicRace>): PublicRace => ({
  id: "race",
  eventId: "event",
  editionId: null,
  eventEditionSlug: null,
  slug: "race",
  name: "80 km",
  eventName: "Trail",
  date: "2027-05-01",
  location: null,
  locationCity: null,
  locationDepartment: null,
  locationRegion: null,
  locationCountry: null,
  searchTerms: [],
  distanceKm: 80,
  elevationGainM: 2500,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

describe("km-effort", () => {
  it("counts 100 m of D+ as 1 km", () => {
    expect(getKmEffort(30, 1500)).toBe(45);
    expect(getKmEffort(10, 0)).toBe(10);
  });

  it("places a course on the ITRA scale at each boundary", () => {
    for (const [kmEffort, points] of [[0, 0], [24.9, 0], [25, 1], [44.9, 1], [45, 2], [75, 3], [115, 4], [155, 5], [210, 6], [400, 6]]) {
      expect(getItraLevel(kmEffort).points).toBe(points);
    }
    expect(ITRA_LEVELS.map(formatItraRange)).toEqual([
      "moins de 25", "25 à 44", "45 à 74", "75 à 114", "115 à 154", "155 à 209", "210 et plus",
    ]);
  });

  it("gives each ITRA level an example that belongs to it", () => {
    for (const level of ITRA_LEVELS) {
      expect(getItraLevel(getKmEffort(level.example.distanceKm, level.example.elevationGainM)).points).toBe(level.points);
    }
  });
});

describe("climb rate compared with the catalogue", () => {
  const catalogue = Array.from({ length: 200 }, (_, index) => race({ id: String(index), distanceKm: 10, elevationGainM: (index + 1) * 10 }));

  it("ranks a course among the races with a distance and a D+", () => {
    const percentiles = getClimbRatePercentiles([...catalogue, race({ elevationGainM: null })]);
    expect(percentiles).toHaveLength(99);
    expect(getClimbRateRank(0, percentiles ?? [])).toBe(0);
    expect(getClimbRateRank(100, percentiles ?? [])).toBe(50);
    expect(getClimbRateRank(1000, percentiles ?? [])).toBe(100);
  });

  it("says nothing when the catalogue is too small or unavailable", () => {
    expect(getClimbRatePercentiles([])).toBeNull();
    expect(getClimbRatePercentiles(catalogue.slice(0, 50))).toBeNull();
  });
});

describe("reference courses", () => {
  const saintelyon = { eventSlug: "asics-saintelyon", name: "SaintéLyon — 80 km" };

  it("takes the latest edition and ignores relays and other formats of the event", () => {
    const courses = getReferenceCourses([
      race({ ...saintelyon, slug: "2025", date: "2025-11-29", elevationGainM: 2200 }),
      race({ ...saintelyon, slug: "2026", date: "2026-11-28" }),
      race({ ...saintelyon, slug: "relay", date: "2027-11-27", name: "SaintéLyon relais 80 km" }),
      race({ ...saintelyon, slug: "short", date: "2027-11-27", name: "SaintExpress", distanceKm: 46 }),
    ]);
    expect(courses).toEqual([{ label: "SaintéLyon", slug: "2026", distanceKm: 80, elevationGainM: 2500, kmEffort: 105 }]);
  });

  it("orders the courses by effort and contrasts those of about 80 km", () => {
    const courses = getReferenceCourses([
      race({ eventSlug: "grand-raid-des-pyrenees", slug: "grp", elevationGainM: 5000 }),
      race({ ...saintelyon, slug: "saintelyon" }),
      race({ eventSlug: "ecotrail-paris-printemps", slug: "ecotrail", distanceKm: 81.8, elevationGainM: 1200 }),
    ]);
    expect(courses.map((course) => course.slug)).toEqual(["ecotrail", "saintelyon", "grp"]);
    expect(getSameDistanceContrast(courses)).toMatchObject({ easiest: { slug: "ecotrail" }, hardest: { slug: "grp" } });
    expect(getSameDistanceContrast(courses.slice(0, 1))).toBeNull();
  });

  it("is empty without a catalogue", () => {
    expect(getReferenceCourses([])).toEqual([]);
    expect(getSameDistanceContrast([])).toBeNull();
  });
});
