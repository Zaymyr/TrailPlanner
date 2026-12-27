import { describe, expect, it } from "vitest";

import type { PublicRace } from "../../../lib/public-races";
import { groupPublicRacesByEvent } from "../../../lib/race-discovery";
import { clusterPlaces, getInitialMapView, getMapPlaces, type MapPlace } from "./catalog-map";

const race = (event: string, overrides: Partial<PublicRace> = {}): PublicRace => ({
  id: `${event}-${overrides.slug ?? "format"}`,
  eventId: event,
  editionId: `${event}-2027`,
  eventEditionSlug: `${event}-2027`,
  eventSlug: event,
  slug: `${event}-format`,
  name: "Format",
  eventName: `Trail ${event}`,
  date: "2027-05-22",
  location: "Annecy, Haute-Savoie, France",
  locationCity: "Annecy",
  locationDepartment: null,
  locationRegion: null,
  locationCountry: "France",
  latitude: 45.9024,
  longitude: 6.1264,
  searchTerms: [],
  distanceKm: 13,
  elevationGainM: 800,
  raceThumbnailUrl: null,
  eventThumbnailUrl: null,
  thumbnailUrl: null,
  externalSiteUrl: null,
  eventWebsiteUrl: null,
  updatedAt: null,
  ...overrides,
});

const matches = (races: PublicRace[], distanceKm: number | null = null) =>
  groupPublicRacesByEvent(races).map((group) => ({ group, distanceKm }));

const place = (key: string, lat: number, lng: number, eventCount = 1): MapPlace => ({
  key, lat, lng, town: key, events: Array.from({ length: eventCount }, (_, index) => ({ key: `${key}-${index}`, name: key, href: "/", details: [] })),
});

describe("getMapPlaces", () => {
  it("gives one marker to the events of one town, with only what its card shows", () => {
    const places = getMapPlaces(matches([
      race("semnoz"),
      race("semnoz", { slug: "ultra", distanceKm: 91 }),
      race("maxi", { eventSlug: null, date: "2027-06-01" }),
      race("vercors", { latitude: 45, longitude: 5.5, locationCity: "Lans-en-Vercors" }),
    ], 42));

    expect(places.map(({ town, events }) => [town, events.length])).toEqual([["Annecy", 2], ["Lans-en-Vercors", 1]]);
    expect(places[0]?.events).toEqual([
      { key: "event:semnoz:edition:semnoz-2027", name: "Trail semnoz", href: "/courses/evenements/semnoz", details: ["22 mai 2027", "13 à 91 km", "à 42 km"] },
      expect.objectContaining({ href: "/courses/evenements/maxi-2027", details: ["1 juin 2027", "13 km", "à 42 km"] }),
    ]);
  });

  it("skips an event without a position", () => {
    expect(getMapPlaces(matches([race("nulle-part", { latitude: null, longitude: null })]))).toEqual([]);
  });
});

describe("getInitialMapView", () => {
  const annecy = place("Annecy", 45.9, 6.1);
  const brest = place("Brest", 48.4, -4.5);
  const reunion = place("Saint-Denis", -20.9, 55.4, 3);

  it("frames mainland France when most towns are there, and counts the events left out", () => {
    const { bounds: [[south, west], [north, east]], outsideCount } = getInitialMapView([annecy, brest, reunion]);
    expect([south, west, north, east].map((value) => Number(value.toFixed(1)))).toEqual([45.8, -4.6, 48.5, 6.2]);
    expect(outsideCount).toBe(3);
  });

  it("frames the results themselves when they are elsewhere", () => {
    const { bounds, outsideCount } = getInitialMapView([reunion]);
    expect(bounds[0][0]).toBeCloseTo(-21);
    expect(outsideCount).toBe(0);
  });
});

describe("clusterPlaces", () => {
  // One degree is ten pixels: enough to reason about distances on a grid.
  const project = ({ lat, lng }: { lat: number; lng: number }) => ({ x: lng * 10, y: -lat * 10 });

  it("groups the markers that would overlap and keeps every event", () => {
    const clusters = clusterPlaces([place("a", 0, 0, 2), place("b", 0, 1), place("c", 0, 20)], project, 40);

    expect(clusters.map(({ places, eventCount }) => [places.map(({ key }) => key), eventCount])).toEqual([[["a", "b"], 3], [["c"], 1]]);
    expect(clusters[0]).toMatchObject({ lat: 0, lng: 0.5 });
  });

  it("never leaves two overlapping groups, even once their centre has moved", () => {
    const places = Array.from({ length: 60 }, (_, index) => place(`p${index}`, (index * 7) % 23, (index * 11) % 31));
    const clusters = clusterPlaces(places, project, 40);

    expect(clusters.reduce((count, cluster) => count + cluster.places.length, 0)).toBe(60);
    const points = clusters.map(project);
    for (const [index, left] of points.entries()) {
      for (const right of points.slice(index + 1)) expect(Math.hypot(left.x - right.x, left.y - right.y)).toBeGreaterThan(40);
    }
  });
});
