export const CATALOG_RADII_KM = [25, 50, 100, 200] as const;
export const DEFAULT_CATALOG_RADIUS_KM = 100;
/** `lieu` of a search around the visitor instead of a town. */
export const OWN_POSITION_LABEL = "Ma position";

/** Centre and radius of a « near me » search. The visitor's own position reaches the URL already rounded. */
export type CatalogLocation = {
  lat: number;
  lng: number;
  radiusKm: (typeof CATALOG_RADII_KM)[number];
  label: string | null;
};
