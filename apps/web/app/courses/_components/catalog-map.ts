import type { EventPlace, MapCluster as SharedMapCluster } from "@trailplanner/shared";

import { getGroupPosition, type CatalogMatch } from "../catalog-query";
import { formatProximity, getEventDateLabel, getEventHref, getFormatsRangeLabel } from "./catalog-display";

// Framing and grouping are shared with the mobile map: see packages/shared/src/catalog-map.ts.
export { clusterPlaces, getBoundsAround, getInitialMapView } from "@trailplanner/shared";
export type { LatLng, MapBounds } from "@trailplanner/shared";

export type MapEvent = {
  key: string;
  name: string;
  href: string;
  /** « 22 mai 2027 · 13 à 91 km », with the distance to the visitor when it is known. */
  details: string[];
};

export type MapPlace = EventPlace<MapEvent>;
export type MapCluster = SharedMapCluster<MapPlace>;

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
