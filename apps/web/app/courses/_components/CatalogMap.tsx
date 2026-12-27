"use client";

import dynamic from "next/dynamic";

import type { CatalogLocation } from "../catalog-location";
import type { MapBounds, MapPlace } from "./catalog-map";

/** `isolate` keeps Leaflet's own layers under the search form and its town list. */
const FRAME_CLASS_NAME = "relative isolate h-[65svh] max-h-[40rem] min-h-[22rem] w-full overflow-hidden rounded-2xl border border-border";

export type CatalogMapProps = {
  places: MapPlace[];
  /** First view of the map when there is no search centre. */
  bounds: MapBounds;
  location: CatalogLocation | null;
};

// Leaflet needs the browser, and only the visitors who open the map download it.
const CatalogMapClient = dynamic(() => import("./CatalogMapClient").then((module) => module.CatalogMapClient), {
  ssr: false,
  loading: () => <div role="status" aria-label="Chargement de la carte" className="h-full w-full animate-pulse bg-muted" />,
});

export function CatalogMap(props: CatalogMapProps) {
  return (
    <div className={FRAME_CLASS_NAME}>
      <CatalogMapClient {...props} />
    </div>
  );
}
