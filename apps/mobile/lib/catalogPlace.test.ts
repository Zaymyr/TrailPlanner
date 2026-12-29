import { describe, expect, it } from 'vitest';

import { filterEventsAround, formatOfTown, groupEventsByTown, isNearby, toCatalogPlace, type CatalogPlace } from './catalogPlace';

const annecy: CatalogPlace = { label: 'Annecy', lat: 45.9, lng: 6.13, radiusKm: 50 };
const event = (id: string, lat: number | null, lng: number | null, town = id) => ({
  id, location: `${town}, France`, location_city: town, location_latitude: lat, location_longitude: lng,
});
const events = [
  event('lyon', 45.764, 4.8357),
  event('clusaz', 45.9044, 6.4236, 'La Clusaz'),
  event('unknown', null, null),
  event('annecy', 45.8992, 6.1294, 'Annecy'),
  event('annecy-2', 45.8992, 6.1294, 'Annecy'),
];

describe('filterEventsAround', () => {
  it('keeps the events within the radius, in their order, with their distance', () => {
    const around = filterEventsAround(events, annecy);
    expect(around.events.map(({ id }) => id)).toEqual(['clusaz', 'annecy', 'annecy-2']);
    expect(around.distanceKmById.get('clusaz')).toBeCloseTo(22.7, 0);
    expect(around.unlocatedCount).toBe(1);
  });

  it('keeps every event without a place and still counts the ones without a position', () => {
    const around = filterEventsAround(events, null);
    expect(around.events).toHaveLength(5);
    expect(around.distanceKmById.size).toBe(0);
    expect(around.unlocatedCount).toBe(1);
  });

  it('widens with the radius', () => {
    expect(filterEventsAround(events, { ...annecy, radiusKm: 200 }).events.map(({ id }) => id)).toContain('lyon');
  });
});

describe('groupEventsByTown', () => {
  it('makes one place per town and leaves out events without a position', () => {
    const places = groupEventsByTown(events);
    expect(places.map((place) => [place.town, place.events.length])).toEqual([['lyon', 1], ['La Clusaz', 1], ['Annecy', 2]]);
  });
});

describe('toCatalogPlace', () => {
  it('rounds the town like the web catalogue', () => {
    expect(toCatalogPlace({ label: ' Annecy ', lat: 45.9024, lng: 6.1264, radiusKm: 50 })).toEqual(annecy);
  });

  it('rejects anything incomplete or out of range', () => {
    for (const value of [
      null,
      'Annecy',
      { ...annecy, label: ' ' },
      { ...annecy, lat: 95 },
      { ...annecy, lng: '6.1' },
      { ...annecy, radiusKm: 30 },
      { ...annecy, lat: Number.NaN },
    ]) expect(toCatalogPlace(value)).toBeNull();
  });
});

describe('labels', () => {
  it('writes the French article and elision', () => {
    expect(['Annecy', 'Évian', 'Lyon', 'Le Havre', 'Les Houches', 'La Clusaz'].map((town) => formatOfTown(town, 'fr')))
      .toEqual(["d'Annecy", "d'Évian", 'de Lyon', 'du Havre', 'des Houches', 'de La Clusaz']);
    expect(formatOfTown('Annecy', 'en')).toBe('of Annecy');
  });

  it('gives no figure under 10 km', () => {
    expect([0, 9.9, 10].map(isNearby)).toEqual([true, true, false]);
  });
});
