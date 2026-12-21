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

export const LIVRET_ACCESS_FORMAT_COPY = {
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
} as const;

const COPY = LIVRET_ACCESS_FORMAT_COPY;

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);

const formatCount = (value: number) => value.toLocaleString("fr-FR");

export function formatLivretTimeRange(startTime: string | null, endTime: string | null): string | null {
  if (startTime && endTime) return `${startTime}–${endTime}`;
  if (startTime) return fill(COPY.fromTime, { time: startTime });
  if (endTime) return fill(COPY.untilTime, { time: endTime });
  return null;
}

/** Edition days (YYYY-MM-DD) as short French dates: « sam. 17 avr. ». */
export function formatLivretDays(days: string[]): string | null {
  const labels = days
    .map((day) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      const parsed = new Date(`${day}T12:00:00Z`);
      if (Number.isNaN(parsed.getTime())) return null;
      return parsed.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    })
    .filter((label): label is string => Boolean(label));
  return labels.length > 0 ? labels.join(" · ") : null;
}

export function summarizeLivretParkings(parkings: LivretParkingInput[]): string {
  const head = parkings.length === 1 ? parkings[0].name : fill(COPY.parkingCount, { count: parkings.length });
  const total = parkings.reduce((sum, parking) => sum + (typeof parking.capacity === "number" && parking.capacity > 0 ? parking.capacity : 0), 0);
  return total > 0 ? `${head} · ${fill(COPY.capacity, { count: formatCount(total) })}` : head;
}

const shuttleTitle = (line: LivretShuttleLineInput) => `${line.from.label ?? COPY.departure} → ${line.to.label ?? COPY.arrival}`;

export function buildLivretParkingBlocks(parkings: LivretParkingInput[]): LivretAccessBlock[] {
  return parkings.map((parking) => {
    const rows: LivretAccessBlock["rows"] = [];
    if (parking.location.label) rows.push({ kind: "address", value: parking.location.label });
    if (typeof parking.capacity === "number" && parking.capacity > 0) rows.push({ kind: "capacity", value: fill(COPY.capacity, { count: formatCount(parking.capacity) }) });
    if (parking.paid !== null) rows.push({ kind: "price", value: parking.paid ? COPY.paid : COPY.free });
    return {
      key: parking.id,
      title: parking.name,
      rows,
      note: parking.note,
      actions: parking.location.googleMapsUrl
        ? [{ key: "maps", kind: "maps", label: COPY.openMaps, ariaLabel: `${COPY.openMaps} - ${parking.name}`, url: parking.location.googleMapsUrl }]
        : [],
    };
  });
}

export function buildLivretShuttleBlocks(lines: LivretShuttleLineInput[]): LivretAccessBlock[] {
  return lines.map((line) => {
    const rows: LivretAccessBlock["rows"] = [];
    const days = formatLivretDays(line.days);
    if (days) rows.push({ kind: "days", value: days });
    const time = formatLivretTimeRange(line.startTime, line.endTime);
    if (time) rows.push({ kind: "time", value: time });
    if (typeof line.frequencyMinutes === "number" && line.frequencyMinutes > 0) rows.push({ kind: "frequency", value: fill(COPY.frequency, { minutes: line.frequencyMinutes }) });
    if (line.free !== null) rows.push({ kind: "price", value: line.free ? COPY.shuttleFree : COPY.shuttlePaid });

    const title = shuttleTitle(line);
    const actions: LivretAccessBlock["actions"] = [];
    if (line.bookingUrl) actions.push({ key: "booking", kind: "booking", label: COPY.bookShuttle, ariaLabel: `${COPY.bookShuttle} - ${title}`, url: line.bookingUrl });
    if (line.from.googleMapsUrl) actions.push({ key: "from", kind: "maps", label: COPY.openDepartureMaps, ariaLabel: `${COPY.openDepartureMaps} - ${line.from.label ?? COPY.departure}`, url: line.from.googleMapsUrl });
    if (line.to.googleMapsUrl && line.to.googleMapsUrl !== line.from.googleMapsUrl) {
      actions.push({ key: "to", kind: "maps", label: COPY.openArrivalMaps, ariaLabel: `${COPY.openArrivalMaps} - ${line.to.label ?? COPY.arrival}`, url: line.to.googleMapsUrl });
    }
    return { key: line.id, title, rows, note: line.note, actions };
  });
}
