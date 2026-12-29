import {
  CATALOG_RADII_KM,
  calculateDistanceKm,
  type CatalogRadiusKm,
  type EventPlace,
  type LatLng,
} from '@trailplanner/shared';

/** Town the Courses screen is searched around. */
export type CatalogPlace = LatLng & { label: string; radiusKm: CatalogRadiusKm };

export type LocatedEvent = {
  id: string;
  location: string | null;
  location_city?: string | null;
  location_latitude?: number | null;
  location_longitude?: number | null;
};

const MAX_LABEL_LENGTH = 80;

function isCoordinate(value: unknown, limit: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;
}

/** About one kilometre, as on the web catalogue: both must keep the same events. */
function roundCoordinate(value: number) {
  return Number(value.toFixed(2));
}

/** Checks a town coming from the search service or from the device before it is used. */
export function toCatalogPlace(value: unknown): CatalogPlace | null {
  if (!value || typeof value !== 'object') return null;
  const { label, lat, lng, radiusKm } = value as Record<string, unknown>;
  const radius = CATALOG_RADII_KM.find((candidate) => candidate === radiusKm);
  const name = typeof label === 'string' ? label.trim().slice(0, MAX_LABEL_LENGTH) : '';
  if (!name || !radius || !isCoordinate(lat, 90) || !isCoordinate(lng, 180)) return null;
  return { label: name, lat: roundCoordinate(lat), lng: roundCoordinate(lng), radiusKm: radius };
}

export function getEventPosition(event: LocatedEvent): LatLng | null {
  const { location_latitude: lat, location_longitude: lng } = event;
  return isCoordinate(lat, 90) && isCoordinate(lng, 180) ? { lat, lng } : null;
}

export type CatalogAround<Event> = {
  /** Order of the input kept: the list stays chronological. */
  events: Event[];
  /** Straight-line distance to the town of each event; empty without a place. */
  distanceKmById: Map<string, number>;
  /** Events matching the other filters whose position is unknown. */
  unlocatedCount: number;
};

export function filterEventsAround<Event extends LocatedEvent>(events: Event[], place: CatalogPlace | null): CatalogAround<Event> {
  const distanceKmById = new Map<string, number>();
  let unlocatedCount = 0;
  const kept = events.filter((event) => {
    const position = getEventPosition(event);
    if (!position) {
      unlocatedCount += 1;
      return !place;
    }
    if (!place) return true;
    const distanceKm = calculateDistanceKm(place.lat, place.lng, position.lat, position.lng);
    if (distanceKm > place.radiusKm) return false;
    distanceKmById.set(event.id, distanceKm);
    return true;
  });
  return { events: kept, distanceKmById, unlocatedCount };
}

/** One entry per town: the stored position is the town centre, so its events share one marker. */
export function groupEventsByTown<Event extends LocatedEvent>(events: Event[]): EventPlace<Event>[] {
  const places = new Map<string, EventPlace<Event>>();
  for (const event of events) {
    const position = getEventPosition(event);
    if (!position) continue;
    const key = `${position.lat},${position.lng}`;
    const place = places.get(key);
    if (place) place.events.push(event);
    else places.set(key, { ...position, key, town: event.location_city ?? event.location ?? '', events: [event] });
  }
  return [...places.values()];
}

/** The position is the town centre: under 10 km a figure would look more precise than it is. */
export function isNearby(distanceKm: number) {
  return distanceKm < 10;
}

/** « d'Annecy », « de Lyon », « du Havre », « des Houches »; "of Annecy" in English. */
export function formatOfTown(town: string, locale: 'fr' | 'en') {
  if (locale === 'en') return `of ${town}`;
  const article = /^(le|les) (.+)$/iu.exec(town);
  if (article) return `${article[1].toLowerCase() === 'le' ? 'du' : 'des'} ${article[2]}`;
  return /^[aeiouyœæ]/iu.test(town.normalize('NFD')) ? `d'${town}` : `de ${town}`;
}
