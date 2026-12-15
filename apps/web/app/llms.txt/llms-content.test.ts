import { describe, expect, it } from "vitest";

import { DEMO_EVENT_ID } from "../../lib/demo-race";
import type { PublicRace } from "../../lib/public-races";
import { buildLlmsTxt } from "./llms-content";

const makeRace = (id: string, overrides: Partial<PublicRace> = {}): PublicRace => ({
  id,
  eventId: null,
  editionId: null,
  eventEditionSlug: null,
  eventSlug: null,
  slug: id,
  name: id,
  eventName: null,
  date: "2027-05-10",
  location: null,
  locationCity: null,
  locationDepartment: null,
  locationRegion: null,
  locationCountry: null,
  regionSlug: "bretagne",
  searchTerms: [],
  distanceKm: 25,
  elevationGainM: 800,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

describe("llms.txt", () => {
  const races = Array.from({ length: 5 }, (_, index) => makeRace(`race-${index}`));
  const text = buildLlmsTxt({
    siteUrl: "https://pace-yourself.com",
    races: [...races, makeRace("demo", { eventId: DEMO_EVENT_ID, regionSlug: "corse" })],
    posts: [
      { title: "Combien de glucides par heure ?", description: "Repères pour l’ultra", canonicalPath: "/blog/glucides", locale: "fr" },
      { title: "Carbs per hour", description: "English", canonicalPath: "/en/blog/carbs", locale: "en" },
    ],
    todayIso: "2026-12-15",
  });

  it("follows the llms.txt layout: title, summary, then link sections", () => {
    expect(text.startsWith("# Pace Yourself\n\n> ")).toBe(true);
    expect(text).toContain("- [Calculateur de glucides trail](https://pace-yourself.com/calculateur-glucides-trail): ");
    expect(text).toContain("## Optional");
  });

  it("lists only indexable landing pages and French guides", () => {
    expect(text).toContain("- [Trails en Bretagne](https://pace-yourself.com/courses/regions/bretagne): 5 formats à venir");
    expect(text).toContain("https://pace-yourself.com/courses/mois/mai-2027");
    expect(text).not.toContain("/courses/regions/corse");
    expect(text).toContain("- [Combien de glucides par heure ?](https://pace-yourself.com/blog/glucides): Repères pour l’ultra");
    expect(text).not.toContain("Carbs per hour");
  });
});
