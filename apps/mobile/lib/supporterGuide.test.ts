import { describe, expect, it } from 'vitest';

import {
  availableGuideKinds,
  buildSupporterShareMessage,
  resolveShareRaceLabel,
  isStayMergedIntoPractical,
  resolveVisibleGuideSections,
  buildGuideAccessPresentation,
  filterGuideTimeline,
  formatCountdown,
  isStopClosed,
  resolveDayLiveState,
  resolveFormatColors,
  resolveGuideStops,
  countGuideDays,
  formatGuideClock,
  formatGuideDateRange,
  formatGuideDay,
  groupGuideTimelineByDay,
  resolveGuideTimeline,
  toRacebookSupporterPoints,
  type SupporterGuideTimelineEntry,
} from './supporterGuide';

const entry = (id: string, date: string, time: string, raceId = 'ultra'): SupporterGuideTimelineEntry => ({
  id, raceId, raceName: raceId, kind: 'start', date, time, label: null, location: null,
});

describe('Supporter Guide presentation', () => {
  it('formats edition dates as a localized range and counts its days', () => {
    expect(formatGuideDateRange('2026-11-13', '2026-11-15', 'fr')).toBe('13 – 15 nov. 2026');
    expect(formatGuideDateRange('2026-11-13', '2026-11-13', 'fr')).toBe('13 nov. 2026');
    expect(countGuideDays('2026-11-13', '2026-11-15')).toBe(3);
    expect(formatGuideDay('2026-11-13', 'fr')).toBe('Vendredi 13 novembre');
  });

  it('prefixes a cutoff on another day with its weekday, never a truncated label', () => {
    expect(formatGuideClock({ date: '2026-11-13', time: '15:00', dayOffset: 0 }, '2026-11-13', 'fr')).toBe('15:00');
    expect(formatGuideClock({ date: '2026-11-14', time: '01:00', dayOffset: 1 }, '2026-11-13', 'fr')).toBe('sam. 01:00');
    expect(formatGuideClock(null, '2026-11-13', 'fr')).toBeNull();
  });

  it('groups the sorted programme by day and filters one race', () => {
    const timeline = [entry('a', '2026-11-13', '14:00'), entry('b', '2026-11-14', '09:00', 'court'), entry('c', '2026-11-14', '12:00')];
    expect(groupGuideTimelineByDay(timeline).map((day) => [day.date, day.entries.length])).toEqual([['2026-11-13', 1], ['2026-11-14', 2]]);
    expect(groupGuideTimelineByDay(timeline, 'court').map((day) => day.entries.map((item) => item.id))).toEqual([['b']]);
  });

  it('rebuilds a chronological programme for an older API response', () => {
    const timeline = resolveGuideTimeline({
      formats: [
        { raceId: 'b', name: 'B', date: '2026-11-15', distanceKm: 35, startTime: '10:00', finishCutoffTime: null, startWaves: [], awards: [], supporterPoints: [], aidStations: [] },
        { raceId: 'c', name: 'C', date: '2026-11-15', distanceKm: 13, startTime: '08:30', finishCutoffTime: null, startWaves: [], awards: [], supporterPoints: [], aidStations: [] },
      ],
    });
    expect(timeline.map((item) => item.time)).toEqual(['08:30', '10:00']);
  });

  it('keeps supporter points without coordinates unroutable instead of pointing at 0,0', () => {
    const [point] = toRacebookSupporterPoints([{ id: 'p', name: 'Col', km: 4, encouragementAllowed: true, assistanceAllowed: false, accessLabel: null, accessNote: null, latitude: null, longitude: null, mapsUrl: null, planUrl: null }]);
    expect(Number.isNaN(point!.latitude)).toBe(true);
  });

  it('merges an identical start and finish like the runner RaceBook', () => {
    const presentation = buildGuideAccessPresentation({
      raceId: 'ultra', raceName: 'Ultra',
      start: { label: null, address: 'Musée de Bibracte', latitude: null, longitude: null, mapsUrl: null },
      finish: { label: null, address: 'musée de  bibracte', latitude: null, longitude: null, mapsUrl: null },
      parking: null, shuttles: 'Navette https://example.com', shuttleSchedule: '6h', roadRestrictions: null, mapUrl: null,
    }, { sameLocation: 'Même lieu', start: 'Départ', finish: 'Arrivée', importantInfo: 'Info', restrictions: 'Restrictions', parking: 'Parkings', shuttles: 'Navettes' });
    expect(presentation?.locations).toHaveLength(1);
    expect(presentation?.locations[0]?.actionUrl).toContain('google.com/maps/search');
    expect(presentation?.transportItems[0]).toMatchObject({ key: 'shuttles', schedule: '6h' });
  });

  it('shows structured parkings and shuttle lines as blocks when the screen passes the block labels', () => {
    const access = {
      raceId: 'ultra', raceName: 'Ultra',
      start: { label: null, address: null, latitude: null, longitude: null, mapsUrl: null },
      finish: { label: null, address: null, latitude: null, longitude: null, mapsUrl: null },
      parking: 'Ancien texte', shuttles: null, shuttleSchedule: null, roadRestrictions: null, mapUrl: null,
      parkings: [{ id: 'p1', name: 'Parking du lac', location: { label: 'Route du lac', googleMapsUrl: 'https://maps.example/p1' }, capacity: 300, paid: false, note: null }],
      shuttleLines: [{ id: 's1', from: { label: 'Lac', googleMapsUrl: null }, to: { label: 'Départ', googleMapsUrl: null }, days: ['2027-06-12'], startTime: '06:00', endTime: null, frequencyMinutes: null, bookingUrl: null, free: null, note: null }],
    };
    const copy = { sameLocation: 'Même lieu', start: 'Départ', finish: 'Arrivée', importantInfo: 'Info', restrictions: 'Restrictions', parking: 'Parkings', shuttles: 'Navettes' };
    const blockCopy = {
      parkingCount: '{count} parkings', capacity: '{count} places', free: 'Gratuit', paid: 'Payant', shuttleFree: 'Gratuite', shuttlePaid: 'Payante',
      fromTime: 'Dès {time}', untilTime: 'Jusqu’à {time}', frequency: 'Toutes les {minutes} min', departureFallback: 'Départ', arrivalFallback: 'Arrivée',
      openMaps: 'Ouvrir dans Maps', openDepartureMaps: 'Itinéraire vers le départ', openArrivalMaps: 'Itinéraire vers l’arrivée', bookShuttle: 'Réserver ma navette',
    };

    const structured = buildGuideAccessPresentation(access, copy, { copy: blockCopy, locale: 'fr' });
    expect(structured?.transportItems.map((item) => item.description)).toEqual(['Parking du lac · 300 places', 'Lac → Départ']);
    expect(structured?.transportItems[0]?.blocks?.[0]?.actions[0]?.url).toBe('https://maps.example/p1');
    expect(structured?.transportItems[1]?.blocks?.[0]?.rows.map((row) => row.value)).toEqual(['sam. 12 juin', 'Dès 06:00']);

    // Without the block labels the free text stays, as before.
    expect(buildGuideAccessPresentation(access, copy)?.transportItems[0]).toMatchObject({ description: 'Ancien texte' });
  });
});

describe('Supporter Guide live programme', () => {
  const at = (id: string, date: string, time: string, kind: SupporterGuideTimelineEntry['kind'] = 'start', raceId = 'ultra'): SupporterGuideTimelineEntry => ({
    id, raceId, raceName: raceId, kind, date, time, label: null, location: null,
  });

  it('filters by type tab and by followed races', () => {
    const entries = [at('a', '2026-11-14', '09:00'), at('b', '2026-11-14', '17:00', 'awards'), at('c', '2026-11-15', '00:00', 'finish_cutoff', 'court')];
    expect(filterGuideTimeline(entries, 'awards', null).map((entry) => entry.id)).toEqual(['b']);
    expect(filterGuideTimeline(entries, 'arrival', null).map((entry) => entry.id)).toEqual(['c']);
    expect(filterGuideTimeline(entries, 'all', new Set(['court'])).map((entry) => entry.id)).toEqual(['c']);
    expect(availableGuideKinds(entries)).toEqual(['start', 'arrival', 'awards']);
  });

  it('keeps event-wide animations whatever races are followed and groups estimated arrivals under Arrivées', () => {
    const entries = [
      { ...at('anim', '2026-11-15', '20:00', 'animation', ''), eventWide: true, label: 'Concert' },
      { ...at('est', '2026-11-15', '15:20', 'arrival_estimate', 'ultra'), audience: 'men' as const },
      at('cut', '2026-11-15', '23:30', 'finish_cutoff', 'ultra'),
    ];
    expect(filterGuideTimeline(entries, 'all', new Set(['court'])).map((entry) => entry.id)).toEqual(['anim']);
    expect(filterGuideTimeline(entries, 'arrival', null).map((entry) => entry.id)).toEqual(['est', 'cut']);
    expect(availableGuideKinds(entries)).toEqual(['arrival', 'animations']);
  });

  it('puts programme podiums under the Podiums tab with the race awards', () => {
    const entries = [
      { ...at('podium', '2026-11-15', '18:15', 'animation', ''), eventWide: true, label: 'Podiums', animationType: 'podium' as const },
      { ...at('concert', '2026-11-15', '19:15', 'animation', ''), eventWide: true, label: 'Apéro-concert', animationType: 'concert' as const },
    ];
    expect(filterGuideTimeline(entries, 'awards', null).map((entry) => entry.id)).toEqual(['podium']);
    expect(filterGuideTimeline(entries, 'animations', null).map((entry) => entry.id)).toEqual(['concert']);
    expect(availableGuideKinds(entries)).toEqual(['awards', 'animations']);
  });

  it('marks past entries, the next one and the now line only on the current day', () => {
    const day = [at('a', '2026-11-14', '09:00'), at('b', '2026-11-14', '12:00'), at('c', '2026-11-14', '17:00')];
    const now = new Date(2026, 10, 14, 13, 4);
    expect(resolveDayLiveState(day, '2026-11-14', now)).toEqual({ statusById: { a: 'past', b: 'past', c: 'next' }, nowIndex: 2 });
    expect(resolveDayLiveState(day, '2026-11-15', now)).toBeNull();
    expect(formatCountdown(new Date(2026, 10, 14, 15, 45), now, 'fr')).toBe('dans 2 h 41');
    expect(formatCountdown(new Date(2026, 10, 14, 13, 30), now, 'fr')).toBe('dans 26 min');
  });

  it('closes a place once its last-runner cutoff has passed', () => {
    const now = new Date(2026, 10, 14, 21, 30);
    expect(isStopClosed({ cutoff: { date: '2026-11-14', time: '21:00', dayOffset: 0 } }, '2026-11-14', now)).toBe(true);
    expect(isStopClosed({ cutoff: { date: '2026-11-15', time: '00:00', dayOffset: 1 } }, '2026-11-14', now)).toBe(false);
    expect(isStopClosed({ cutoff: null }, '2026-11-14', now)).toBe(false);
  });

  it('falls back to one stop per row for an older API response', () => {
    const stops = resolveGuideStops({
      raceId: 'r', name: 'R', date: '2026-11-14', distanceKm: 20, startTime: '09:00', finishCutoffTime: null, startWaves: [], awards: [],
      supporterPoints: [{ id: 'p', name: 'Col', km: 5, encouragementAllowed: true, assistanceAllowed: false, accessLabel: null, accessNote: null, latitude: 1, longitude: 2, mapsUrl: null, planUrl: null }],
      aidStations: [{ id: 's', name: 'Ravito', km: 3, assistanceAllowed: true, supportersAccess: 'allowed', maxStopMinutes: null, amenities: [], cutoffTime: '11:00' }],
    });
    expect(stops.map((stop) => [stop.id, stop.aidStation])).toEqual([['s:s', true], ['p:p', false]]);
    expect(stops[0]?.cutoff).toEqual({ date: null, time: '11:00', dayOffset: 0 });
  });
});

describe('Supporter Guide format colours', () => {
  it('assigns one stable design-system colour per format by increasing distance', () => {
    const colours = resolveFormatColors([
      { raceId: 'ultra', distanceKm: 82, name: 'Ultra' },
      { raceId: 'court', distanceKm: 18, name: 'Court' },
      { raceId: 'moyen', distanceKm: 42, name: 'Moyen' },
    ]);
    expect(colours).toEqual({ court: '#2B6CB0', moyen: '#C05621', ultra: '#6B46C1' });
  });
});

describe('supporter share message', () => {
  const templates = {
    withTime: 'Suis ma course {raceName} le {date}, départ {time} : infos. {url}',
    noTime: 'Suis ma course {raceName} le {date} : infos. {url}',
  };
  const base = { templates, raceName: 'Boucles de l’Oison', raceDate: '2026-11-15', url: 'https://x/y', locale: 'fr' as const };

  it('names the race, the day and the start time', () => {
    const { message, hasTime } = buildSupporterShareMessage({ ...base, startTime: '08:30' });
    expect(hasTime).toBe(true);
    expect(message).toContain('Boucles de l’Oison');
    expect(message).toContain('départ 08:30');
    expect(message).toContain('15');
    expect(message.endsWith('https://x/y')).toBe(true);
  });

  it('names the event first and the format in brackets', () => {
    const { message } = buildSupporterShareMessage({ ...base, eventName: 'Boucles de l’Oison', raceName: 'Course 7,5 km', startTime: '09:20' });
    expect(message).toContain('Suis ma course Boucles de l’Oison (Course 7,5 km) le');
    expect(message).not.toContain('{');
  });

  it('does not repeat the event or fall back wrongly', () => {
    expect(resolveShareRaceLabel('Trail TST', 'Balcon des Érables')).toBe('Trail TST (Balcon des Érables)');
    expect(resolveShareRaceLabel('Trail des Crêtes', 'Trail des Crêtes – 42 km')).toBe('Trail des Crêtes – 42 km');
    expect(resolveShareRaceLabel('Ultra des Cimes', 'Ultra des Cimes')).toBe('Ultra des Cimes');
    expect(resolveShareRaceLabel(null, 'Course 7,5 km')).toBe('Course 7,5 km');
    expect(resolveShareRaceLabel('  ', 'Course 7,5 km')).toBe('Course 7,5 km');
  });

  it('uses the variant without time when the start time is missing', () => {
    for (const startTime of [null, undefined, '  ']) {
      const { message, hasTime } = buildSupporterShareMessage({ ...base, startTime });
      expect(hasTime).toBe(false);
      expect(message).not.toContain('départ');
      expect(message).not.toContain('{');
    }
  });
});

describe('stay tab merged into practical', () => {
  const lodging = { mode: 'affiliate' as const, name: 'Booking', logoUrl: null, headline: null, clickUrl: 'https://b' };
  const stay = { id: 's', type: 'accommodation' as const, name: 'Gîte', description: null, location: { label: null, address: null, latitude: null, longitude: null, mapsUrl: null }, websiteUrl: null, phone: null };

  it('merges a stay tab that only holds the affiliate link', () => {
    expect(isStayMergedIntoPractical({ stayServices: [], lodgingPartner: lodging })).toBe(true);
    expect(isStayMergedIntoPractical({ stayServices: [stay], lodgingPartner: lodging })).toBe(false);
    expect(isStayMergedIntoPractical({ stayServices: [], lodgingPartner: null })).toBe(false);
  });

  it('keeps the stay tab only when it lists real services, and practical when it carries the link', () => {
    const guide = {
      formats: [], timeline: [], onSiteServices: [], stayServices: [], lodgingPartner: lodging,
      practical: { access: [], thirdPartyBibPickup: [], emergencyPhone: null, links: [] },
    } as unknown as Parameters<typeof resolveVisibleGuideSections>[0];
    expect(resolveVisibleGuideSections(guide)).toEqual(['practical']);
    expect(resolveVisibleGuideSections({ ...guide, stayServices: [stay] })).toEqual(['stay']);
  });
});
