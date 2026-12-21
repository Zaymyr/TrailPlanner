import type {
  RacebookAccessDetailBlock,
  RacebookAccessDetailRow,
} from '../components/racebook/RacebookAccessSection';
import type { MobileTranslations } from '../locales/types';

/**
 * Turns the organizer's structured parkings and shuttle lines (`access.parkings[]`,
 * `access.shuttleLines[]`) into ready-to-render detail blocks, one per item, instead of
 * a flattened text line with raw Maps URLs.
 */

type AccessLocationInput = { label: string | null; googleMapsUrl: string | null };

export type AccessParkingInput = {
  id: string;
  name: string;
  location: AccessLocationInput;
  capacity: number | null;
  paid: boolean | null;
  note: string | null;
};

export type AccessShuttleLineInput = {
  id: string;
  from: AccessLocationInput;
  to: AccessLocationInput;
  days: string[];
  startTime: string | null;
  endTime: string | null;
  frequencyMinutes: number | null;
  bookingUrl: string | null;
  free: boolean | null;
  note: string | null;
};

export type AccessFormatCopy = {
  parkingCount: string;
  capacity: string;
  free: string;
  paid: string;
  shuttleFree: string;
  shuttlePaid: string;
  fromTime: string;
  untilTime: string;
  frequency: string;
  departureFallback: string;
  arrivalFallback: string;
  openMaps: string;
  openDepartureMaps: string;
  openArrivalMaps: string;
  bookShuttle: string;
};

export type AccessFormatLocale = 'fr' | 'en';

type AccessCatalogKeys =
  | 'racebookAccessParkingCount' | 'racebookAccessCapacity' | 'racebookAccessFree' | 'racebookAccessPaid'
  | 'racebookAccessShuttleFree' | 'racebookAccessShuttlePaid' | 'racebookAccessFromTime' | 'racebookAccessUntilTime'
  | 'racebookAccessFrequency' | 'racebookAccessDeparture' | 'racebookAccessArrival' | 'racebookAccessOpenMaps'
  | 'racebookAccessOpenDepartureMaps' | 'racebookAccessOpenArrivalMaps' | 'racebookAccessBookShuttle';

/** The access block labels from the `catalog` locale namespace (RaceBook and Livret supporter). */
export function accessFormatCopyFromCatalog(catalog: Pick<MobileTranslations['catalog'], AccessCatalogKeys>): AccessFormatCopy {
  return {
    parkingCount: catalog.racebookAccessParkingCount,
    capacity: catalog.racebookAccessCapacity,
    free: catalog.racebookAccessFree,
    paid: catalog.racebookAccessPaid,
    shuttleFree: catalog.racebookAccessShuttleFree,
    shuttlePaid: catalog.racebookAccessShuttlePaid,
    fromTime: catalog.racebookAccessFromTime,
    untilTime: catalog.racebookAccessUntilTime,
    frequency: catalog.racebookAccessFrequency,
    departureFallback: catalog.racebookAccessDeparture,
    arrivalFallback: catalog.racebookAccessArrival,
    openMaps: catalog.racebookAccessOpenMaps,
    openDepartureMaps: catalog.racebookAccessOpenDepartureMaps,
    openArrivalMaps: catalog.racebookAccessOpenArrivalMaps,
    bookShuttle: catalog.racebookAccessBookShuttle,
  };
}

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);
}

function formatNumber(value: number, locale: AccessFormatLocale): string {
  return value.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US');
}

/** "08:00–18:00", "Dès 08:00", "Jusqu'à 18:00" or null. */
export function formatAccessTimeRange(
  startTime: string | null,
  endTime: string | null,
  copy: Pick<AccessFormatCopy, 'fromTime' | 'untilTime'>,
): string | null {
  if (startTime && endTime) return `${startTime}–${endTime}`;
  if (startTime) return fill(copy.fromTime, { time: startTime });
  if (endTime) return fill(copy.untilTime, { time: endTime });
  return null;
}

/** Edition days (YYYY-MM-DD) as short localized dates: "sam. 17 avr.". */
export function formatAccessDays(days: string[], locale: AccessFormatLocale): string | null {
  const labels = days
    .map((day) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      // Noon UTC keeps the calendar day stable whatever the device time zone.
      const parsed = new Date(`${day}T12:00:00Z`);
      if (Number.isNaN(parsed.getTime())) return null;
      return parsed.toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      });
    })
    .filter((label): label is string => Boolean(label));
  return labels.length > 0 ? labels.join(' · ') : null;
}

/** List preview for the parking row: "2 parkings · 1 700 places". */
export function summarizeAccessParkings(
  parkings: AccessParkingInput[],
  copy: Pick<AccessFormatCopy, 'parkingCount' | 'capacity'>,
  locale: AccessFormatLocale,
): string {
  const count = parkings.length === 1 ? parkings[0].name : fill(copy.parkingCount, { count: parkings.length });
  const capacities = parkings.map((parking) => parking.capacity).filter((value): value is number => typeof value === 'number' && value > 0);
  const total = capacities.reduce((sum, value) => sum + value, 0);
  return total > 0 ? `${count} · ${fill(copy.capacity, { count: formatNumber(total, locale) })}` : count;
}

function shuttleTitle(line: AccessShuttleLineInput, copy: Pick<AccessFormatCopy, 'departureFallback' | 'arrivalFallback'>): string {
  return `${line.from.label ?? copy.departureFallback} → ${line.to.label ?? copy.arrivalFallback}`;
}

/** List preview for the shuttle row: first line, then "+N" for the others. */
export function summarizeAccessShuttles(
  lines: AccessShuttleLineInput[],
  copy: Pick<AccessFormatCopy, 'departureFallback' | 'arrivalFallback'>,
): string {
  if (lines.length === 0) return '';
  const first = shuttleTitle(lines[0], copy);
  return lines.length > 1 ? `${first} · +${lines.length - 1}` : first;
}

export function buildParkingBlocks(
  parkings: AccessParkingInput[],
  copy: AccessFormatCopy,
  locale: AccessFormatLocale,
): RacebookAccessDetailBlock[] {
  return parkings.map((parking) => {
    const rows: RacebookAccessDetailRow[] = [];
    if (parking.location.label) rows.push({ icon: 'location-outline', value: parking.location.label });
    if (typeof parking.capacity === 'number' && parking.capacity > 0) {
      rows.push({ icon: 'people-outline', value: fill(copy.capacity, { count: formatNumber(parking.capacity, locale) }) });
    }
    if (parking.paid !== null) rows.push({ icon: 'cash-outline', value: parking.paid ? copy.paid : copy.free });
    return {
      key: parking.id,
      title: parking.name,
      rows,
      note: parking.note,
      actions: parking.location.googleMapsUrl
        ? [{
            key: 'maps',
            icon: 'navigate-outline',
            label: copy.openMaps,
            accessibilityLabel: `${copy.openMaps} - ${parking.name}`,
            url: parking.location.googleMapsUrl,
          }]
        : [],
    };
  });
}

export function buildShuttleBlocks(
  lines: AccessShuttleLineInput[],
  copy: AccessFormatCopy,
  locale: AccessFormatLocale,
): RacebookAccessDetailBlock[] {
  return lines.map((line) => {
    const rows: RacebookAccessDetailRow[] = [];
    const days = formatAccessDays(line.days, locale);
    if (days) rows.push({ icon: 'calendar-outline', value: days });
    const time = formatAccessTimeRange(line.startTime, line.endTime, copy);
    if (time) rows.push({ icon: 'time-outline', value: time });
    if (typeof line.frequencyMinutes === 'number' && line.frequencyMinutes > 0) {
      rows.push({ icon: 'repeat-outline', value: fill(copy.frequency, { minutes: line.frequencyMinutes }) });
    }
    if (line.free !== null) rows.push({ icon: 'cash-outline', value: line.free ? copy.shuttleFree : copy.shuttlePaid });

    const fromLabel = line.from.label ?? copy.departureFallback;
    const toLabel = line.to.label ?? copy.arrivalFallback;
    const actions: RacebookAccessDetailBlock['actions'] = [];
    if (line.bookingUrl) {
      actions.push({ key: 'booking', icon: 'open-outline', label: copy.bookShuttle, accessibilityLabel: `${copy.bookShuttle} - ${fromLabel} → ${toLabel}`, url: line.bookingUrl });
    }
    if (line.from.googleMapsUrl) {
      actions.push({ key: 'from', icon: 'navigate-outline', label: copy.openDepartureMaps, accessibilityLabel: `${copy.openDepartureMaps} - ${fromLabel}`, url: line.from.googleMapsUrl });
    }
    if (line.to.googleMapsUrl && line.to.googleMapsUrl !== line.from.googleMapsUrl) {
      actions.push({ key: 'to', icon: 'navigate-outline', label: copy.openArrivalMaps, accessibilityLabel: `${copy.openArrivalMaps} - ${toLabel}`, url: line.to.googleMapsUrl });
    }
    return { key: line.id, title: shuttleTitle(line, copy), rows, note: line.note, actions };
  });
}
