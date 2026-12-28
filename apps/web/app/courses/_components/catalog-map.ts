import { getGroupPosition, type CatalogMatch } from "../catalog-query";
import { formatProximity, getEventDateLabel, getEventHref, getFormatsRangeLabel } from "./catalog-display";

export type LatLng = { lat: number; lng: number };
/** South-west then north-east corner, as Leaflet expects them. */
export type MapBounds = [[number, number], [number, number]];

export type MapEvent = {
  key: string;
  name: string;
  href: string;
  /** « 22 mai 2027 · 13 à 91 km », with the distance to the visitor when it is known. */
  details: string[];
};

/** Every event of one town: the stored position is the town centre, so they share one marker. */
export type MapPlace = LatLng & { key: string; town: string; events: MapEvent[] };

/** Mainland France and Corsica, where nearly every event is. */
const MAINLAND_FRANCE: MapBounds = [[41.3, -5.2], [51.1, 9.6]];

const isInside = ({ lat, lng }: LatLng, [[south, west], [north, east]]: MapBounds) =>
  lat >= south && lat <= north && lng >= west && lng <= east;

/** Only what a marker and its card show: the full catalogue rows never reach the browser. */
export const getMapPlaces = (matches: CatalogMatch[]): MapPlace[] => {
  const places = new Map<string, MapPlace>();
  for (const { group, distanceKm } of matches) {
    const position = getGroupPosition(group);
    const firstRace = group.races[0];
    if (!position || !firstRace) continue;

    const key = `${position.lat},${position.lng}`;
    const place = places.get(key) ?? {
      ...position,
      key,
      town: firstRace.locationCity ?? firstRace.location ?? "Lieu à confirmer",
      events: [],
    };
    place.events.push({
      key: group.key,
      name: group.eventName ?? firstRace.name,
      href: getEventHref(group.races) ?? `/courses/${firstRace.slug}`,
      details: [
        getEventDateLabel(group.races),
        getFormatsRangeLabel(group.races.map((race) => ({ ...race, elevationGainM: null }))),
        distanceKm !== null ? formatProximity(distanceKm) : null,
      ].filter((detail): detail is string => Boolean(detail)),
    });
    places.set(key, place);
  }
  return [...places.values()];
};

/** Smallest frame around the points, kept at least about 20 km wide so a single town is not shown street by street. */
export const getBoundsAround = (points: LatLng[]): MapBounds => {
  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const margin = 0.1;
  return [
    [Math.min(...lats) - margin, Math.min(...lngs) - margin],
    [Math.max(...lats) + margin, Math.max(...lngs) + margin],
  ];
};

/**
 * Opens on the results of mainland France when they are the majority: a few events on other
 * continents would otherwise zoom the map out to the whole world. `outsideCount` says how many
 * events that leaves out of the first view.
 */
export const getInitialMapView = (places: MapPlace[]): { bounds: MapBounds; outsideCount: number } => {
  if (!places.length) return { bounds: MAINLAND_FRANCE, outsideCount: 0 };
  const inFrance = places.filter((place) => isInside(place, MAINLAND_FRANCE));
  const shown = inFrance.length * 2 >= places.length ? inFrance : places;
  const countEvents = (list: MapPlace[]) => list.reduce((count, place) => count + place.events.length, 0);
  return { bounds: getBoundsAround(shown), outsideCount: countEvents(places) - countEvents(shown) };
};

export type MapCluster = LatLng & { key: string; places: MapPlace[]; eventCount: number };

type Point = { x: number; y: number };

const toCluster = (places: MapPlace[]): MapCluster => ({
  key: places.map((place) => place.key).join("|"),
  lat: places.reduce((sum, place) => sum + place.lat, 0) / places.length,
  lng: places.reduce((sum, place) => sum + place.lng, 0) / places.length,
  places,
  eventCount: places.reduce((count, place) => count + place.events.length, 0),
});

const mergeOnce = (clusters: MapCluster[], project: (position: LatLng) => Point, radiusPx: number): MapCluster[] => {
  const pending = clusters.map((cluster) => ({ cluster, point: project(cluster) }));
  const merged: MapCluster[] = [];
  while (pending.length) {
    const [{ point }] = pending;
    const isNear = (other: { point: Point }) => Math.hypot(other.point.x - point.x, other.point.y - point.y) <= radiusPx;
    const near = pending.filter(isNear);
    merged.push(near.length > 1 ? toCluster(near.flatMap(({ cluster }) => cluster.places)) : near[0].cluster);
    pending.splice(0, pending.length, ...pending.filter((other) => !isNear(other)));
  }
  return merged;
};

/**
 * Groups the places whose markers would overlap at the current zoom, until none do: a group sits at
 * the middle of its towns, which can bring it next to another one. `project` gives absolute pixels,
 * so moving the map never regroups anything; only a zoom does.
 */
export const clusterPlaces = (places: MapPlace[], project: (position: LatLng) => Point, radiusPx: number): MapCluster[] => {
  let clusters = places.map((place) => toCluster([place]));
  for (;;) {
    const merged = mergeOnce(clusters, project, radiusPx);
    if (merged.length === clusters.length) return merged;
    clusters = merged;
  }
};
