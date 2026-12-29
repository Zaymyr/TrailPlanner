import {
  clusterPlaces,
  getBoundsAround,
  getInitialMapView,
  type EventPlace,
  type LatLng,
  type MapBounds,
  type MapCluster,
} from '@trailplanner/shared';

import type { CatalogPlace } from './catalogPlace';

/** Same limits as the web catalogue map. */
export const CATALOG_MAP_MAX_ZOOM = 13;
const CLUSTER_RADIUS_PX = 40;
const TILE_SIZE = 256;
const KM_PER_LATITUDE_DEGREE = 111.2;

/** Web Mercator pixels at a zoom level: what Leaflet's `map.project` returns. */
export function projectToPixels({ lat, lng }: LatLng, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const sine = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return {
    x: scale * (lng / 360 + 0.5),
    y: scale * (0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI)),
  };
}

export function clusterAtZoom<Event>(places: EventPlace<Event>[], zoom: number): MapCluster<EventPlace<Event>>[] {
  return clusterPlaces(places, (position) => projectToPixels(position, zoom), CLUSTER_RADIUS_PX);
}

/** The whole search circle, or the results when no town is chosen. */
export function getCatalogMapBounds(places: EventPlace[], place: CatalogPlace | null): MapBounds {
  if (!place) return getInitialMapView(places).bounds;
  const latSpan = place.radiusKm / KM_PER_LATITUDE_DEGREE;
  const lngSpan = latSpan / Math.cos((place.lat * Math.PI) / 180);
  return [
    [place.lat - latSpan, place.lng - lngSpan],
    [place.lat + latSpan, place.lng + lngSpan],
  ];
}

export { getBoundsAround };

export type CatalogMapMarker = LatLng & {
  key: string;
  count: number;
  favorite: boolean;
  selected: boolean;
  label: string;
};

/** Everything the page inside the WebView can say. Anything else is ignored. */
export type CatalogMapMessage =
  | { type: 'ready'; zoom: number }
  | { type: 'zoom'; zoom: number }
  | { type: 'marker'; key: string }
  | { type: 'background' }
  | { type: 'tiles'; ok: boolean }
  | { type: 'failed' };

export function parseCatalogMapMessage(raw: string): CatalogMapMessage | null {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!message || typeof message !== 'object') return null;
  const { type, zoom, key, ok } = message as Record<string, unknown>;
  if (type === 'ready' || type === 'zoom') {
    return typeof zoom === 'number' && zoom >= 0 && zoom <= 24 ? { type, zoom } : null;
  }
  if (type === 'marker') return typeof key === 'string' ? { type, key } : null;
  if (type === 'tiles') return typeof ok === 'boolean' ? { type, ok } : null;
  return type === 'background' || type === 'failed' ? { type } : null;
}

/** JSON safe inside a `<script>` and inside injected JavaScript. */
export function toScriptJson(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
