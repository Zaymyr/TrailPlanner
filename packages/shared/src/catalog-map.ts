/** Search radii offered around a town, on the web catalogue and in the mobile app. */
export const CATALOG_RADII_KM = [25, 50, 100, 200] as const;
export type CatalogRadiusKm = (typeof CATALOG_RADII_KM)[number];
export const DEFAULT_CATALOG_RADIUS_KM: CatalogRadiusKm = 100;

export type LatLng = { lat: number; lng: number };
/** South-west then north-east corner, as Leaflet expects them. */
export type MapBounds = [[number, number], [number, number]];
/** Every event of one town: the stored position is the town centre, so they share one marker. */
export type EventPlace<Event = unknown> = LatLng & { key: string; town: string; events: Event[] };

/** Mainland France and Corsica, where nearly every event is. */
const MAINLAND_FRANCE: MapBounds = [[41.3, -5.2], [51.1, 9.6]];

const isInside = ({ lat, lng }: LatLng, [[south, west], [north, east]]: MapBounds) =>
  lat >= south && lat <= north && lng >= west && lng <= east;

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
export const getInitialMapView = <Place extends EventPlace>(places: Place[]): { bounds: MapBounds; outsideCount: number } => {
  if (!places.length) return { bounds: MAINLAND_FRANCE, outsideCount: 0 };
  const inFrance = places.filter((place) => isInside(place, MAINLAND_FRANCE));
  const shown = inFrance.length * 2 >= places.length ? inFrance : places;
  const countEvents = (list: Place[]) => list.reduce((count, place) => count + place.events.length, 0);
  return { bounds: getBoundsAround(shown), outsideCount: countEvents(places) - countEvents(shown) };
};

export type MapCluster<Place extends EventPlace = EventPlace> = LatLng & { key: string; places: Place[]; eventCount: number };

type Point = { x: number; y: number };

const toCluster = <Place extends EventPlace>(places: Place[]): MapCluster<Place> => ({
  key: places.map((place) => place.key).join("|"),
  lat: places.reduce((sum, place) => sum + place.lat, 0) / places.length,
  lng: places.reduce((sum, place) => sum + place.lng, 0) / places.length,
  places,
  eventCount: places.reduce((count, place) => count + place.events.length, 0),
});

const mergeOnce = <Place extends EventPlace>(clusters: MapCluster<Place>[], project: (position: LatLng) => Point, radiusPx: number): MapCluster<Place>[] => {
  const pending = clusters.map((cluster) => ({ cluster, point: project(cluster) }));
  const merged: MapCluster<Place>[] = [];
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
export const clusterPlaces = <Place extends EventPlace>(places: Place[], project: (position: LatLng) => Point, radiusPx: number): MapCluster<Place>[] => {
  let clusters = places.map((place) => toCluster([place]));
  for (;;) {
    const merged = mergeOnce(clusters, project, radiusPx);
    if (merged.length === clusters.length) return merged;
    clusters = merged;
  }
};
