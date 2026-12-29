import type { CatalogRadiusKm } from "@trailplanner/shared";

export { CATALOG_RADII_KM, DEFAULT_CATALOG_RADIUS_KM } from "@trailplanner/shared";

/** `lieu` of a search around the visitor instead of a town. */
export const OWN_POSITION_LABEL = "Ma position";

/** Centre and radius of a « near me » search. The visitor's own position reaches the URL already rounded. */
export type CatalogLocation = {
  lat: number;
  lng: number;
  radiusKm: CatalogRadiusKm;
  label: string | null;
};
