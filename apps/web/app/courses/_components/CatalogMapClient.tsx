"use client";

import { useMemo, useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { divIcon, latLng, type LatLngBoundsExpression } from "leaflet";
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents, ZoomControl } from "react-leaflet";

import { clusterPlaces, getBoundsAround, type MapCluster, type MapPlace } from "./catalog-map";
import type { CatalogMapProps } from "./CatalogMap";

const BRAND_COLOR = "#2D5016";
/** Town centres are about a kilometre accurate: closer than this, the map would suggest a precise start line. */
const MAX_ZOOM = 13;
const CLUSTER_RADIUS_PX = 40;
/** The tap area; the visible dot is smaller. */
const ICON_SIZE_PX = 44;

const ATTRIBUTION = [
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  'Positions : <a href="https://geo.api.gouv.fr">geo.api.gouv.fr</a>, <a href="https://www.geonames.org">GeoNames</a> (CC BY 4.0)',
].join(" | ");

const pluralizeEvents = (count: number) => `${count} événement${count > 1 ? "s" : ""}`;

const createIcon = (eventCount: number, isCluster: boolean) => {
  const size = isCluster ? (eventCount >= 10 ? "h-11 w-11 text-sm" : "h-9 w-9 text-sm") : eventCount > 1 ? "h-7 w-7 text-xs" : "h-5 w-5";
  const halo = isCluster ? "ring-4 ring-brand/25" : "";
  return divIcon({
    className: "",
    iconSize: [ICON_SIZE_PX, ICON_SIZE_PX],
    popupAnchor: [0, -8],
    html: `<span class="flex h-full w-full items-center justify-center"><span class="flex items-center justify-center rounded-full border-2 border-white bg-brand font-bold text-brand-foreground shadow-md ${size} ${halo}">${eventCount > 1 ? eventCount : ""}</span></span>`,
  });
};

function ClusterMarker({ cluster }: { cluster: MapCluster }) {
  const map = useMap();
  const icon = useMemo(() => createIcon(cluster.eventCount, true), [cluster.eventCount]);
  return (
    <Marker
      position={[cluster.lat, cluster.lng]}
      icon={icon}
      title={`${pluralizeEvents(cluster.eventCount)}, zoomer`}
      eventHandlers={{ click: () => map.fitBounds(getBoundsAround(cluster.places)) }}
    />
  );
}

function PlaceMarker({ place }: { place: MapPlace }) {
  const icon = useMemo(() => createIcon(place.events.length, false), [place.events.length]);
  return (
    <Marker position={[place.lat, place.lng]} icon={icon} title={`${place.town}, ${pluralizeEvents(place.events.length)}`}>
      <Popup maxHeight={260} minWidth={210} maxWidth={270}>
        <p className="!m-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{place.town}</p>
        <ul className="divide-y divide-border">
          {place.events.map((event) => (
            <li key={event.key} className="py-2">
              <Link href={event.href as Route} className="block text-sm font-semibold !text-brand hover:underline">{event.name}</Link>
              <span className="block text-xs text-muted-foreground">{event.details.join(" · ")}</span>
            </li>
          ))}
        </ul>
      </Popup>
    </Marker>
  );
}

function PlaceMarkers({ places }: { places: MapPlace[] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const clusters = useMemo(
    () => clusterPlaces(places, (place) => map.project([place.lat, place.lng], zoom), CLUSTER_RADIUS_PX),
    [map, places, zoom],
  );
  return clusters.map((cluster) =>
    cluster.places.length > 1
      ? <ClusterMarker key={cluster.key} cluster={cluster} />
      : <PlaceMarker key={cluster.key} place={cluster.places[0]} />,
  );
}

export function CatalogMapClient({ places, bounds, location }: CatalogMapProps) {
  const center = location ? latLng(location.lat, location.lng) : null;
  const radiusM = (location?.radiusKm ?? 0) * 1_000;
  const initialBounds: LatLngBoundsExpression = center ? center.toBounds(radiusM * 2) : bounds;

  return (
    <MapContainer bounds={initialBounds} maxZoom={MAX_ZOOM} zoomControl={false} className="h-full w-full">
      {/* Out of the way of the cards, which open above their marker. */}
      <ZoomControl position="bottomright" zoomInTitle="Zoomer" zoomOutTitle="Dézoomer" />
      <TileLayer attribution={ATTRIBUTION} url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {center ? (
        <>
          <Circle center={center} radius={radiusM} interactive={false} pathOptions={{ color: BRAND_COLOR, weight: 1.5, fillOpacity: 0.05 }} />
          <CircleMarker center={center} radius={6} interactive={false} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#F0873A", fillOpacity: 1 }} />
        </>
      ) : null}
      <PlaceMarkers places={places} />
    </MapContainer>
  );
}
