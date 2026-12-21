import { describe, expect, it } from 'vitest';

import {
  buildParkingBlocks,
  buildShuttleBlocks,
  formatAccessDays,
  formatAccessTimeRange,
  summarizeAccessParkings,
  summarizeAccessShuttles,
  type AccessFormatCopy,
  type AccessParkingInput,
  type AccessShuttleLineInput,
} from './racebookAccessFormat';

const copy: AccessFormatCopy = {
  parkingCount: '{count} parkings',
  capacity: '{count} places',
  free: 'Gratuit',
  paid: 'Payant',
  shuttleFree: 'Gratuite',
  shuttlePaid: 'Payante',
  fromTime: 'Dès {time}',
  untilTime: 'Jusqu’à {time}',
  frequency: 'Toutes les {minutes} min',
  departureFallback: 'Départ',
  arrivalFallback: 'Arrivée',
  openMaps: 'Ouvrir dans Maps',
  openDepartureMaps: 'Itinéraire vers le départ',
  openArrivalMaps: 'Itinéraire vers l’arrivée',
  bookShuttle: 'Réserver ma navette',
};

const parking = (overrides: Partial<AccessParkingInput> = {}): AccessParkingInput => ({
  id: 'parking-village',
  name: 'Parking du village',
  location: { label: 'Village, Saint-Vincent-sur-Oust', googleMapsUrl: 'https://maps.example/village' },
  capacity: 1500,
  paid: null,
  note: 'Grands champs à côté du village.',
  ...overrides,
});

const shuttle = (overrides: Partial<AccessShuttleLineInput> = {}): AccessShuttleLineInput => ({
  id: 'navette-collet',
  from: { label: 'Allevard centre', googleMapsUrl: 'https://maps.example/allevard' },
  to: { label: 'Collet d’Allevard', googleMapsUrl: 'https://maps.example/collet' },
  days: ['2027-06-12'],
  startTime: '08:00',
  endTime: null,
  frequencyMinutes: null,
  bookingUrl: null,
  free: false,
  note: '7 € par personne.',
  ...overrides,
});

describe('racebook access formatting', () => {
  it('formats a time range, a start only, an end only, or nothing', () => {
    expect(formatAccessTimeRange('08:00', '18:00', copy)).toBe('08:00–18:00');
    expect(formatAccessTimeRange('08:00', null, copy)).toBe('Dès 08:00');
    expect(formatAccessTimeRange(null, '18:00', copy)).toBe('Jusqu’à 18:00');
    expect(formatAccessTimeRange(null, null, copy)).toBeNull();
  });

  it('formats edition days as short localized dates and ignores invalid values', () => {
    expect(formatAccessDays(['2027-06-12'], 'fr')).toBe('sam. 12 juin');
    expect(formatAccessDays(['2027-06-12', '2027-06-13'], 'en')).toBe('Sat, Jun 12 · Sun, Jun 13');
    expect(formatAccessDays(['nope'], 'fr')).toBeNull();
    expect(formatAccessDays([], 'fr')).toBeNull();
  });

  it('summarizes parkings with the name of a single one, or a count, plus the total capacity', () => {
    expect(summarizeAccessParkings([parking()], copy, 'en')).toBe('Parking du village · 1,500 places');
    expect(summarizeAccessParkings([parking(), parking({ id: 'b', capacity: 200 })], copy, 'en')).toBe('2 parkings · 1,700 places');
    expect(summarizeAccessParkings([parking({ capacity: null })], copy, 'fr')).toBe('Parking du village');
  });

  it('summarizes shuttles with the first line and the number of others', () => {
    expect(summarizeAccessShuttles([shuttle()], copy)).toBe('Allevard centre → Collet d’Allevard');
    expect(summarizeAccessShuttles([shuttle(), shuttle({ id: 'b' })], copy)).toBe('Allevard centre → Collet d’Allevard · +1');
    expect(summarizeAccessShuttles([shuttle({ from: { label: null, googleMapsUrl: null } })], copy)).toBe('Départ → Collet d’Allevard');
  });

  it('builds one parking block with its own Maps button and no raw URL in the text', () => {
    const [block] = buildParkingBlocks([parking({ paid: false })], copy, 'en');
    expect(block.title).toBe('Parking du village');
    expect(block.rows.map((row) => row.value)).toEqual(['Village, Saint-Vincent-sur-Oust', '1,500 places', 'Gratuit']);
    expect(block.note).toBe('Grands champs à côté du village.');
    expect(block.actions).toEqual([
      expect.objectContaining({ label: 'Ouvrir dans Maps', accessibilityLabel: 'Ouvrir dans Maps - Parking du village', url: 'https://maps.example/village' }),
    ]);
  });

  it('keeps days, a lone start time and a paid shuttle, with booking and directions buttons', () => {
    const [block] = buildShuttleBlocks([shuttle({ bookingUrl: 'https://book.example', frequencyMinutes: 20 })], copy, 'fr');
    expect(block.title).toBe('Allevard centre → Collet d’Allevard');
    expect(block.rows.map((row) => row.value)).toEqual(['sam. 12 juin', 'Dès 08:00', 'Toutes les 20 min', 'Payante']);
    expect(block.actions.map((action) => action.key)).toEqual(['booking', 'from', 'to']);
  });
});
