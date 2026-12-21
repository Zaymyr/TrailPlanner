/**
 * Structured parkings and shuttle lines (`access.parkings[]`, `access.shuttleLines[]`)
 * shaped for the web Livret coureur: one block per item, with its own rows and
 * labelled actions, instead of one flattened text line holding raw Maps URLs.
 * Mirrors `apps/mobile/lib/racebookAccessFormat.ts`.
 */

type LocationInput = { label: string | null; googleMapsUrl: string | null };

export type LivretParkingInput = {
  id: string;
  name: string;
  location: LocationInput;
  capacity: number | null;
  paid: boolean | null;
  note: string | null;
};

export type LivretShuttleLineInput = {
  id: string;
  from: LocationInput;
  to: LocationInput;
  days: string[];
  startTime: string | null;
  endTime: string | null;
  frequencyMinutes: number | null;
  bookingUrl: string | null;
  free: boolean | null;
  note: string | null;
};

export type LivretAccessRowKind = "address" | "capacity" | "price" | "days" | "time" | "frequency";

export type LivretAccessBlock = {
  key: string;
  title: string;
  rows: Array<{ kind: LivretAccessRowKind; value: string }>;
  note: string | null;
  actions: Array<{ key: string; kind: "maps" | "booking"; label: string; ariaLabel: string; url: string }>;
};

export const LIVRET_ACCESS_FORMAT_COPY: Record<
  "parkingCount" | "capacity" | "free" | "paid" | "shuttleFree" | "shuttlePaid" | "fromTime" | "untilTime" | "frequency" | "departure" | "arrival" | "openMaps" | "openDepartureMaps" | "openArrivalMaps" | "bookShuttle",
  string
> = {
  parkingCount: "{count} parkings",
  capacity: "{count} places",
  free: "Gratuit",
  paid: "Payant",
  shuttleFree: "Gratuite",
  shuttlePaid: "Payante",
  fromTime: "Dès {time}",
  untilTime: "Jusqu’à {time}",
  frequency: "Toutes les {minutes} min",
  departure: "Départ",
  arrival: "Arrivée",
  openMaps: "Ouvrir dans Maps",
  openDepartureMaps: "Itinéraire vers le départ",
  openArrivalMaps: "Itinéraire vers l’arrivée",
  bookShuttle: "Réserver ma navette",
};

export type LivretAccessFormatCopy = typeof LIVRET_ACCESS_FORMAT_COPY;
export type LivretAccessFormatLocale = "fr" | "en";

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);

const tag = (locale: LivretAccessFormatLocale) => (locale === "fr" ? "fr-FR" : "en-US");
const formatCount = (value: number, locale: LivretAccessFormatLocale) => value.toLocaleString(tag(locale));

export function formatLivretTimeRange(startTime: string | null, endTime: string | null, copy: LivretAccessFormatCopy = LIVRET_ACCESS_FORMAT_COPY): string | null {
  if (startTime && endTime) return `${startTime}–${endTime}`;
  if (startTime) return fill(copy.fromTime, { time: startTime });
  if (endTime) return fill(copy.untilTime, { time: endTime });
  return null;
}

/** Edition days (YYYY-MM-DD) as short localized dates: « sam. 17 avr. ». */
export function formatLivretDays(days: string[], locale: LivretAccessFormatLocale = "fr"): string | null {
  const labels = days
    .map((day) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      const parsed = new Date(`${day}T12:00:00Z`);
      if (Number.isNaN(parsed.getTime())) return null;
      return parsed.toLocaleDateString(tag(locale), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    })
    .filter((label): label is string => Boolean(label));
  return labels.length > 0 ? labels.join(" · ") : null;
}

export function summarizeLivretParkings(parkings: LivretParkingInput[], copy: LivretAccessFormatCopy = LIVRET_ACCESS_FORMAT_COPY, locale: LivretAccessFormatLocale = "fr"): string {
  const head = parkings.length === 1 ? parkings[0].name : fill(copy.parkingCount, { count: parkings.length });
  const total = parkings.reduce((sum, parking) => sum + (typeof parking.capacity === "number" && parking.capacity > 0 ? parking.capacity : 0), 0);
  return total > 0 ? `${head} · ${fill(copy.capacity, { count: formatCount(total, locale) })}` : head;
}

const shuttleTitle = (line: LivretShuttleLineInput, copy: LivretAccessFormatCopy) => `${line.from.label ?? copy.departure} → ${line.to.label ?? copy.arrival}`;

export function buildLivretParkingBlocks(parkings: LivretParkingInput[], copy: LivretAccessFormatCopy = LIVRET_ACCESS_FORMAT_COPY, locale: LivretAccessFormatLocale = "fr"): LivretAccessBlock[] {
  return parkings.map((parking) => {
    const rows: LivretAccessBlock["rows"] = [];
    if (parking.location.label) rows.push({ kind: "address", value: parking.location.label });
    if (typeof parking.capacity === "number" && parking.capacity > 0) rows.push({ kind: "capacity", value: fill(copy.capacity, { count: formatCount(parking.capacity, locale) }) });
    if (parking.paid !== null) rows.push({ kind: "price", value: parking.paid ? copy.paid : copy.free });
    return {
      key: parking.id,
      title: parking.name,
      rows,
      note: parking.note,
      actions: parking.location.googleMapsUrl
        ? [{ key: "maps", kind: "maps", label: copy.openMaps, ariaLabel: `${copy.openMaps} - ${parking.name}`, url: parking.location.googleMapsUrl }]
        : [],
    };
  });
}

export function buildLivretShuttleBlocks(lines: LivretShuttleLineInput[], copy: LivretAccessFormatCopy = LIVRET_ACCESS_FORMAT_COPY, locale: LivretAccessFormatLocale = "fr"): LivretAccessBlock[] {
  return lines.map((line) => {
    const rows: LivretAccessBlock["rows"] = [];
    const days = formatLivretDays(line.days, locale);
    if (days) rows.push({ kind: "days", value: days });
    const time = formatLivretTimeRange(line.startTime, line.endTime, copy);
    if (time) rows.push({ kind: "time", value: time });
    if (typeof line.frequencyMinutes === "number" && line.frequencyMinutes > 0) rows.push({ kind: "frequency", value: fill(copy.frequency, { minutes: line.frequencyMinutes }) });
    if (line.free !== null) rows.push({ kind: "price", value: line.free ? copy.shuttleFree : copy.shuttlePaid });

    const title = shuttleTitle(line, copy);
    const actions: LivretAccessBlock["actions"] = [];
    if (line.bookingUrl) actions.push({ key: "booking", kind: "booking", label: copy.bookShuttle, ariaLabel: `${copy.bookShuttle} - ${title}`, url: line.bookingUrl });
    if (line.from.googleMapsUrl) actions.push({ key: "from", kind: "maps", label: copy.openDepartureMaps, ariaLabel: `${copy.openDepartureMaps} - ${line.from.label ?? copy.departure}`, url: line.from.googleMapsUrl });
    if (line.to.googleMapsUrl && line.to.googleMapsUrl !== line.from.googleMapsUrl) {
      actions.push({ key: "to", kind: "maps", label: copy.openArrivalMaps, ariaLabel: `${copy.openArrivalMaps} - ${line.to.label ?? copy.arrival}`, url: line.to.googleMapsUrl });
    }
    return { key: line.id, title, rows, note: line.note, actions };
  });
}
