/**
 * Display units. Every stored value stays metric (km, m); the unit system only
 * changes how a value is shown. It is a per-account preference, independent
 * from the language: an English-speaking runner in Europe keeps kilometres.
 */

export const UNIT_SYSTEMS = ['metric', 'imperial'] as const;

export type UnitSystem = (typeof UNIT_SYSTEMS)[number];

export const DEFAULT_UNIT_SYSTEM: UnitSystem = 'metric';

export const KM_PER_MILE = 1.609344;
export const FEET_PER_METER = 3.280839895;

export const isUnitSystem = (value: unknown): value is UnitSystem =>
  typeof value === 'string' && (UNIT_SYSTEMS as readonly string[]).includes(value);

/** Kilometres expressed in the distance unit of the system (km or miles). */
export const distanceFromKm = (km: number, unitSystem: UnitSystem): number =>
  unitSystem === 'imperial' ? km / KM_PER_MILE : km;

/** Metres expressed in the elevation unit of the system (m or feet). */
export const elevationFromMeters = (meters: number, unitSystem: UnitSystem): number =>
  unitSystem === 'imperial' ? meters * FEET_PER_METER : meters;

export const distanceUnitLabel = (unitSystem: UnitSystem): string => (unitSystem === 'imperial' ? 'mi' : 'km');

export const elevationUnitLabel = (unitSystem: UnitSystem): string => (unitSystem === 'imperial' ? 'ft' : 'm');

type FormatOptions = {
  /** BCP 47 tag, usually `getLocaleDefinition(locale).intlTag`. */
  intlTag: string;
  unitSystem?: UnitSystem;
  maximumFractionDigits?: number;
};

/** `24,8 km` in French, `15.4 mi` for an imperial English account. */
export function formatDistance(km: number, { intlTag, unitSystem = 'metric', maximumFractionDigits = 1 }: FormatOptions): string {
  const value = new Intl.NumberFormat(intlTag, { maximumFractionDigits }).format(distanceFromKm(km, unitSystem));
  return `${value} ${distanceUnitLabel(unitSystem)}`;
}

/** Elevation gain or altitude, always rounded to the unit. */
export function formatElevation(meters: number, { intlTag, unitSystem = 'metric' }: Omit<FormatOptions, 'maximumFractionDigits'>): string {
  const value = new Intl.NumberFormat(intlTag, { maximumFractionDigits: 0 }).format(elevationFromMeters(meters, unitSystem));
  return `${value} ${elevationUnitLabel(unitSystem)}`;
}
