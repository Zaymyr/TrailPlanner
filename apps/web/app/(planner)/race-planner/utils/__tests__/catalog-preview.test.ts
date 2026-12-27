import { describe, expect, it } from "vitest";

import {
  catalogCourseToParsedGpx,
  elevationGainFromProfile,
  keepCatalogAidStationsOnGpxImport,
  mapCatalogAidStations,
  resolvePreviewElevationGain,
} from "../catalog-preview";

const profile = [
  { distanceKm: 0, elevationM: 300 },
  { distanceKm: 5, elevationM: 450 },
  { distanceKm: 10, elevationM: 380 },
  { distanceKm: 15, elevationM: 520 },
];

describe("catalog preview helpers", () => {
  it("sums only positive elevation deltas", () => {
    expect(elevationGainFromProfile(profile)).toBe(290);
    expect(elevationGainFromProfile([])).toBe(0);
  });

  it("maps catalog aid stations in order, without the finish or stations beyond the course", () => {
    const stations = mapCatalogAidStations(
      [
        { id: "b", name: "Col", km: 18.6, water_available: true, solid_available: true, assistance_allowed: true, order_index: 1 },
        { id: "a", name: "Plateau", km: 9.5, water_available: true, solid_available: false, assistance_allowed: false, order_index: 0 },
        { name: "Arrivée", km: 25, order_index: 2 },
      ],
      25,
    );
    expect(stations).toEqual([
      { name: "Plateau", distanceKm: 9.5, sourceAidStationId: "a", waterRefill: true, solidRefill: false, assistanceAllowed: false },
      { name: "Col", distanceKm: 18.6, sourceAidStationId: "b", waterRefill: true, solidRefill: true, assistanceAllowed: true },
    ]);
  });

  it("prefers the catalog D+, then the profile gain, then the fallback", () => {
    expect(resolvePreviewElevationGain(470, profile, 2200)).toBe(470);
    expect(resolvePreviewElevationGain(null, profile, 2200)).toBe(290);
    expect(resolvePreviewElevationGain(undefined, [], 2200)).toBe(2200);
  });
});

describe("catalogCourseToParsedGpx", () => {
  it("adds the finish after the waypoint stations and keeps the profile without coordinates", () => {
    const parsed = catalogCourseToParsedGpx(
      { distanceKm: 15.04, elevationGainM: 290, elevationProfile: profile, waypointAidStations: [{ name: "Ravito", distanceKm: 7 }], finishName: null },
      "Arrivée",
    );

    expect(parsed.distanceKm).toBe(15);
    expect(parsed.aidStations).toEqual([
      expect.objectContaining({ name: "Ravito", distanceKm: 7 }),
      expect.objectContaining({ name: "Arrivée", distanceKm: 15 }),
    ]);
    expect(parsed.elevationProfile.length).toBeGreaterThanOrEqual(2);
    expect(parsed.elevationProfile.every((point) => !("lat" in point))).toBe(true);
  });
});

describe("keepCatalogAidStationsOnGpxImport", () => {
  const catalogStations = [
    { name: "Plateau", distanceKm: 9.5, sourceAidStationId: "a" },
    { name: "Col", distanceKm: 18.6, sourceAidStationId: "b" },
    { name: "Hors tracé", distanceKm: 40, sourceAidStationId: "c" },
  ];
  const finishOnly = { distanceKm: 25, aidStations: [{ name: "Arrivée", distanceKm: 25 }], elevationProfile: profile };

  it("keeps the catalog aid stations inside the course when the file has none", () => {
    expect(keepCatalogAidStationsOnGpxImport(catalogStations, finishOnly)?.map((station) => station.name)).toEqual(["Plateau", "Col"]);
  });

  it("lets the file or the default win otherwise", () => {
    const withStation = { ...finishOnly, aidStations: [{ name: "Ravito", distanceKm: 12 }, ...finishOnly.aidStations] };
    expect(keepCatalogAidStationsOnGpxImport(catalogStations, withStation)).toBeNull();
    expect(keepCatalogAidStationsOnGpxImport([{ name: "Exemple", distanceKm: 9 }], finishOnly)).toBeNull();
    expect(keepCatalogAidStationsOnGpxImport(undefined, finishOnly)).toBeNull();
  });
});
