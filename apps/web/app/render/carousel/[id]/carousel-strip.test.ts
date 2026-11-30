import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { buildBriefSnapshot } from "../../../../lib/carousels/carousel-brief";
import { buildPlanSnapshot, mergeCloseStations, type CarouselRaceData } from "../../../../lib/carousels/carousel-plan";
import { buildWeekSnapshot } from "../../../../lib/carousels/carousel-week";
import { CarouselStrip, sharedHydration, weekNameSize } from "./CarouselStrip";
import { primaryFontFamily } from "./carousel-styles";

describe("render fonts", () => {
  it("waits only for the self-hosted face, never the local Arial fallback of next/font", () => {
    expect(primaryFontFamily("'__Bricolage_Grotesque_a1b2c3', '__Bricolage_Grotesque_Fallback_a1b2c3'")).toBe("'__Bricolage_Grotesque_a1b2c3'");
    expect(primaryFontFamily("'__JetBrains_Mono_x'")).toBe("'__JetBrains_Mono_x'");
  });
});

const race: CarouselRaceData = {
  raceId: "r", raceName: "SaintéLyon", eventName: "Asics SaintéLyon", shortName: "SaintéLyon", raceDate: "2026-11-28", startTime: "23:30",
  distanceKm: 80, elevationGainM: 2_500, elevationLossM: 2_650,
  profile: Array.from({ length: 81 }, (_, km) => ({ km, elevationM: 400 + Math.sin(km / 6) * 250 })), lat: 45.43, lon: 4.39,
  stations: [17, 32, 46, 60, 67].map((km) => ({ name: `Ravito ${km}`, km, waterAvailable: true, solidAvailable: true, cutoffTime: null })),
  finishCutoffTime: null, startName: "Saint-Étienne", finishName: "Lyon",
  livret: { available: false, equipment: false, bibPickup: false, access: false, services: false },
};

const render = (snapshot: Parameters<typeof CarouselStrip>[0]["snapshot"]) =>
  renderToStaticMarkup(React.createElement(CarouselStrip, { snapshot, fontClassName: "f" }));

describe("carousel strip", () => {
  it("draws the plan as one 3-slide strip with the band, the table and the sections", () => {
    const result = buildPlanSnapshot(race);
    if (!result.ok) throw new Error(result.reason);
    const html = render(result.snapshot);
    expect(html).toContain("width:3240px");
    // No-break spaces: « : » and « ? » never start a line.
    expect(html).toMatch(/SaintéLyon 80\skm\u00A0: combien manger\u00A0\?/);
    expect(html).not.toContain("au total</text>");
    expect(html).toContain("KM 17 · Ravito 17");
    expect(html).toContain("tronçon par tronçon");
    expect(html).not.toMatch(/\b1\s*\/\s*3\b/);
  });

  it("shows water and sodium once, under the table, when every objective shares them", () => {
    const result = buildPlanSnapshot(race);
    if (!result.ok) throw new Error(result.reason);
    expect(sharedHydration(result.snapshot.objectives)).not.toBeNull();
    const html = render(result.snapshot);
    expect(html).toContain("QUEL QUE SOIT");
    expect(html).not.toContain("ML / HEURE");
    const [first, ...rest] = result.snapshot.objectives;
    const differing = [first, ...rest.map((objective) => ({ ...objective, waterMlPerHour: objective.waterMlPerHour + 50 }))];
    expect(sharedHydration(differing)).toBeNull();
    expect(render({ ...result.snapshot, objectives: differing })).toContain("ML / HEURE");
  });

  it("hides a zero D+ on the cover and merges aid stations a few metres apart", () => {
    const flat = buildPlanSnapshot({ ...race, elevationGainM: 0, profile: null });
    if (!flat.ok) throw new Error(flat.reason);
    expect(flat.snapshot.dplus).toBeNull();
    expect(render(flat.snapshot)).not.toContain("D+ ");
    const twin = (km: number, solid: boolean, cutoffTime: string | null) => ({ name: `Ravito ${km}`, km, waterAvailable: true, solidAvailable: solid, cutoffTime });
    const merged = mergeCloseStations([twin(10.1, true, "09:00"), twin(8.4, true, null), twin(10, false, null), twin(25.7, true, null)]);
    expect(merged.map((station) => station.km)).toEqual([8.4, 10, 25.7]);
    expect(merged[1]).toMatchObject({ name: "Ravito 10", solidAvailable: true, cutoffTime: "09:00" });
  });

  it("draws the brief and the week", () => {
    const brief = buildBriefSnapshot({
      eventName: "Asics SaintéLyon", raceTitle: "SaintéLyon 80 km", shortLabel: "SAINTÉLYON 80 KM", raceDate: "2026-11-28", distanceKm: 80, elevationGainM: 2_500,
      stations: race.stations, finishCutoffTime: null, nightStart: true, livret: race.livret,
    });
    const briefHtml = render(brief);
    expect(briefHtml).toContain("Les ravitos.");
    expect(briefHtml).toContain("LE PLUS LONG TRONÇON");
    expect(briefHtml).toContain("ARRIVÉE");
    const week = buildWeekSnapshot([{ eventId: "e", name: "SaintéLyon", location: null, formats: [{ raceId: "a", name: "80 km", date: "2026-11-28", distanceKm: 80, elevationGainM: 2_500, participationMode: "solo" }] }], "2026-11-23");
    if (!week) throw new Error("no week");
    expect(render(week)).toContain("SAM. 28 NOV.");
    // A long name steps down instead of being cut at the edge of the slide.
    expect([weekNameSize(54, "Trail du Loup Blanc"), weekNameSize(54, "HOKA Chiang Mai Thailand by UTMB®"), weekNameSize(54, "Ultra-Trail Kosciuszko by UTMB — Australie"), weekNameSize(32, "HOKA Chiang Mai Thailand by UTMB®")]).toEqual([54, 42, 34, 32]);
  });
});
