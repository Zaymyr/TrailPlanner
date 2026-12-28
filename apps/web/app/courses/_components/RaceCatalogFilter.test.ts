import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PublicRace } from "../../../lib/public-races";
import { getCatalogView, parseCatalogQuery, type CatalogSearchParams } from "../catalog-query";
import { formatProximity, getEventDateLabel, getEventLocationLabel, getFormatsRangeLabel } from "./catalog-display";
import { EventRaceGroup, StandaloneRaceCard } from "./RaceCards";
import { RaceCatalogFilter } from "./RaceCatalogFilter";

const race = (overrides: Partial<PublicRace>): PublicRace => ({
  id: crypto.randomUUID(),
  eventId: "11111111-1111-4111-8111-111111111111",
  editionId: "22222222-2222-4222-8222-222222222222",
  slug: "format",
  name: "Format",
  eventName: "Événement",
  date: "2026-11-28",
  location: "Saint-Étienne – Lyon",
  locationCity: "Lyon",
  locationDepartment: null,
  locationRegion: null,
  locationCountry: "France",
  searchTerms: [],
  distanceKm: 80,
  elevationGainM: 2300,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

vi.mock("server-only", () => ({}));
// The components rely on Next's automatic JSX runtime; the test transform needs React in scope.
vi.hoisted(async () => {
  (globalThis as { React?: unknown }).React = await import("react");
});

describe("catalog event labels", () => {
  it("formats a compact range within one month", () => {
    expect(getEventDateLabel([
      race({ date: "2026-11-27" }),
      race({ date: "2026-11-28" }),
    ])).toBe("27–28 nov. 2026");
  });

  it("formats a compact range across months and years", () => {
    expect(getEventDateLabel([
      race({ date: "2026-11-30" }),
      race({ date: "2026-12-01" }),
    ])).toBe("30 nov. – 1 déc. 2026");
    expect(getEventDateLabel([
      race({ date: "2026-12-31" }),
      race({ date: "2027-01-01" }),
    ])).toBe("31 déc. 2026 – 1 janv. 2027");
  });

  it("uses the normalized common city when format locations differ", () => {
    expect(getEventLocationLabel([
      race({ location: "Saint-Étienne – Lyon", locationCity: "Lyon" }),
      race({ location: "Sainte-Catherine – Lyon", locationCity: "Lyon" }),
    ])).toBe("Lyon");
  });

  it("counts distinct departure locations when there is no common city", () => {
    expect(getEventLocationLabel([
      race({ location: "Chamonix", locationCity: null }),
      race({ location: "Courmayeur", locationCity: null }),
      race({ location: "Chamonix", locationCity: null }),
    ])).toBe("2 lieux de départ");
  });
});

describe("format label within its event", () => {
  it("drops a repeated event prefix for display only", async () => {
    const { getFormatLabelWithinEvent } = await import("./catalog-display");
    expect(getFormatLabelWithinEvent("SaintéLyon — SaintéTic", "SaintéLyon")).toBe("SaintéTic");
    expect(getFormatLabelWithinEvent("Ultra-Trail Kosciuszko by UTMB - Kosci 50K", "Ultra-Trail Kosciuszko by UTMB")).toBe("Kosci 50K");
    expect(getFormatLabelWithinEvent("Trail du Lac", "Festival des Cimes")).toBe("Trail du Lac");
    expect(getFormatLabelWithinEvent("SaintéLyon", "SaintéLyon")).toBe("SaintéLyon");
    expect(getFormatLabelWithinEvent("Course", null)).toBe("Course");
  });
});

describe("card header", () => {
  const renderCard = (overrides: Partial<PublicRace>) => {
    const only = race(overrides);
    return renderToStaticMarkup(createElement(EventRaceGroup, {
      group: { key: "event", eventId: only.eventId, editionId: only.editionId, eventName: only.eventName, races: [only] },
    }));
  };
  const official = "https://official.example/";

  it("links the event name to its hub, once, and keeps the registration link apart", () => {
    const html = renderCard({ eventSlug: "evenement", eventWebsiteUrl: official });
    expect(html.match(/href="\/courses\/evenements\/evenement"/g)).toHaveLength(1);
    expect(html).toMatch(/<h3[^>]*><a[^>]*href="\/courses\/evenements\/evenement"[^>]*>Événement/);
    expect(html).toMatch(new RegExp(`<a href="${official}" target="_blank" rel="noopener noreferrer" aria-label="S’inscrire à Événement[^>]*>S’inscrire`));
    expect(html).not.toContain("Voir l’événement");
  });

  it("shows no registration link without an official site, and no image without one", () => {
    const html = renderCard({ eventSlug: "evenement" });
    expect(html).not.toContain("S’inscrire");
    expect(html).not.toContain("<img");
    expect(renderCard({ eventThumbnailUrl: "https://images.example/a.jpg" })).toContain('<img src="https://images.example/a.jpg"');
  });

  it("links a standalone race to its own page", () => {
    const html = renderToStaticMarkup(createElement(StandaloneRaceCard, { race: race({ name: "Trail seul", slug: "trail-seul", eventId: null, eventName: null }) }));
    expect(html).toMatch(/<h3[^>]*><a[^>]*href="\/courses\/trail-seul"[^>]*>Trail seul/);
  });
});

describe("collapsed formats", () => {
  const renderGroup = (races: PublicRace[]) => renderToStaticMarkup(createElement(EventRaceGroup, {
    group: { key: "event", eventId: races[0].eventId, editionId: races[0].editionId, eventName: "Événement", races },
  }));

  it("keeps every format link in the HTML of a closed disclosure", () => {
    const html = renderGroup(["a", "b", "c", "d"].map((slug) => race({ slug })));
    const details = html.slice(html.indexOf("<details"), html.indexOf("</details>"));
    expect(details).toMatch(/^<details class="[^"]*">/);
    expect(details).toContain("Voir les 4 formats");
    for (const slug of ["a", "b", "c", "d"]) expect(details).toContain(`href="/courses/${slug}"`);
  });

  it("shows the only format of an event without a disclosure", () => {
    const html = renderGroup([race({ slug: "solo" })]);
    expect(html).not.toContain("<details");
    expect(html).toContain('href="/courses/solo"');
  });

  it("recaps the distance range and the highest D+, skipping unknown values", () => {
    expect(getFormatsRangeLabel([
      { distanceKm: 12.5, elevationGainM: null },
      { distanceKm: 80, elevationGainM: 950 },
      { distanceKm: null, elevationGainM: 0 },
    ])).toBe("12,5 à 80 km · jusqu’à 950 m D+");
    expect(getFormatsRangeLabel([{ distanceKm: 10, elevationGainM: null }, { distanceKm: 10, elevationGainM: null }])).toBe("10 km");
    expect(getFormatsRangeLabel([{ distanceKm: null, elevationGainM: null }])).toBeNull();
  });
});

describe("« near me » results", () => {
  const renderCatalog = (races: PublicRace[], params: CatalogSearchParams) => renderToStaticMarkup(
    createElement(RaceCatalogFilter, { view: getCatalogView(races, parseCatalogQuery(params), "2026-09-10") }),
  );
  const chambery = race({ slug: "chambery", latitude: 45.57, longitude: 5.92 });
  const unlocated = race({ slug: "nulle-part", eventId: "33333333-3333-4333-8333-333333333333" });
  const annecy = { lat: "45.9", lng: "6.13", lieu: "Annecy" };

  it("does not claim more precision than a town centre gives", () => {
    expect(formatProximity(0)).toBe("à moins de 10 km");
    expect(formatProximity(9.9)).toBe("à moins de 10 km");
    expect(formatProximity(41.6)).toBe("à 42 km");
  });

  it("shows the distance on the card, says what it means and what is left out", () => {
    const html = renderCatalog([chambery, unlocated], annecy);

    expect(html).toContain("à 40 km");
    expect(html).toContain("à vol d’oiseau");
    expect(html).toContain("1 événement sans position n’est pas affiché.");
    expect(html).not.toContain("nulle-part");
  });

  it("offers a wider radius when nothing is close enough", () => {
    const html = renderCatalog([chambery], { ...annecy, rayon: "25" });

    expect(html).toContain("à moins de 25 km");
    expect(html).toContain("/courses?lieu=Annecy&amp;lat=45.9&amp;lng=6.13&amp;rayon=50");
  });

  it("adds no distance and no notice to the ordinary catalogue", () => {
    const html = renderCatalog([chambery, unlocated], {});

    expect(html).toContain("nulle-part");
    expect(html).not.toContain("à vol d’oiseau");
    expect(html).not.toContain("à 40 km");
  });
});

describe("list and map switch", () => {
  const renderCatalog = (races: PublicRace[], params: CatalogSearchParams) => renderToStaticMarkup(
    createElement(RaceCatalogFilter, { view: getCatalogView(races, parseCatalogQuery(params), "2026-09-10") }),
  );
  const annecy = race({ slug: "annecy", latitude: 45.9, longitude: 6.13 });

  it("keeps the list as the default and links the map without loading it", () => {
    const html = renderCatalog([annecy], { distance: "ultra" });

    expect(html).toContain('href="/courses/annecy"');
    expect(html).toMatch(/<a[^>]*rel="nofollow"[^>]*href="\/courses\?distance=ultra&amp;vue=carte"/);
    expect(html).not.toContain("Chargement de la carte");
  });

  it("replaces the cards by the map, and keeps the view on the next search", () => {
    const html = renderCatalog([annecy, race({ slug: "nulle-part", eventId: "33333333-3333-4333-8333-333333333333" })], { vue: "carte" });

    expect(html).toContain("Chargement de la carte");
    expect(html).toContain('<input type="hidden" name="vue" value="carte"/>');
    expect(html).toContain("1 événement sans position n’est pas affiché.");
    expect(html).not.toContain('href="/courses/annecy"');
  });
});
