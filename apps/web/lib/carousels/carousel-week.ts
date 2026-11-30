import { formatNumber, formatWeekRange, formatWeekdayDay, formatWeekdayDayMonth, isoWeekNumber, upper } from "./carousel-format";

/**
 * « La semaine qui vient » (pure): the Monday-Sunday races of the catalog, a signpost cover with one
 * plank per event and a list with one row per event. Rules: docs/05-integrations/instagram-carousels.md.
 */

export type WeekFormat = {
  raceId: string;
  name: string;
  date: string;
  distanceKm: number;
  elevationGainM: number | null;
  participationMode: string | null;
};

export type WeekEvent = {
  eventId: string;
  name: string;
  location: string | null;
  /** Outside France: listed after the French races. */
  abroad?: boolean;
  formats: WeekFormat[];
};

/** `more`: distances of the event the plank does not show (« +5 »). */
export type WeekPlank = { name: string; cotes: string; more: number; side: "right" | "left" };
export type WeekTile = { km: string; dplus: string | null };
/** One event: its day or days, its place, one tile per distance (`moreTiles` are not shown). */
export type WeekRow = { name: string; meta: string | null; days: string; tiles: WeekTile[]; moreTiles: number };
export type WeekDensity = "tall" | "regular" | "compact";

export type WeekSnapshot = {
  series: "week";
  range: string;
  subtitle: string;
  label: string;
  planks: WeekPlank[];
  density: WeekDensity;
  rows: WeekRow[];
  /** Events of the week not listed (cap), « + N autres courses ». */
  more: number;
  eventCount: number;
};

/** Relays, duos, teams and walks are not « courses » for this series. */
const EXCLUDED_FORMAT = /relais|relay|\bduo|team|[ée]quipe|marche|rando|walk|nordique/i;
export const COVER_PLANKS_MAX = 5;
/** A plank lists every distance up to this many; beyond, the three longest and « +N ». */
export const PLANK_DISTANCES_MAX = 4;
export const LIST_ROWS_MAX = 7;
/** Tiles of a row: they always fit one line, so every row of a density has the same height. */
export const ROW_TILES_MAX = 7;
/**
 * Slide 2 vertical layout (px): the footer card « Ta course y est ? » always keeps this safe margin
 * under it, so it never sits at the bottom edge of the post.
 */
export const WEEK_LIST_BOTTOM_MARGIN = 120;
const SLIDE_HEIGHT = 1350;
const LIST_TOP = 166; // top padding 72 + header 70 + gap 24
const FOOTER_CARD_HEIGHT = 112; // two lines of 30 px text + 2 × 20 px padding
const FOOTER_GAP = 24;
export const WEEK_MORE_LINE_HEIGHT = 44; // « + N autres courses » line and its margin
/** Height the list (rows, gaps and the « + N » line) may use, between the header and the footer card. */
export const WEEK_LIST_HEIGHT = SLIDE_HEIGHT - WEEK_LIST_BOTTOM_MARGIN - FOOTER_CARD_HEIGHT - FOOTER_GAP - LIST_TOP;
/** Rendered row height and gap between rows for each density (upper bounds, measured on the slide). */
export const WEEK_ROW_HEIGHT: Record<WeekDensity, number> = { tall: 198, regular: 160, compact: 114 };
export const WEEK_ROW_GAP: Record<WeekDensity, number> = { tall: 44, regular: 28, compact: 10 };

export const isListedFormat = (format: WeekFormat) =>
  format.participationMode !== "relay"
  && !EXCLUDED_FORMAT.test(format.name)
  && Number.isFinite(format.distanceKm)
  && format.distanceKm > 0;

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Events of the week, only their listed formats, ordered by priority: France first, then more
 * formats, then the longest format, then the name and the id (deterministic).
 */
export const selectWeekEvents = (events: WeekEvent[], monday: string) => {
  const sunday = addDays(monday, 6);
  return events
    .map((event) => ({
      ...event,
      formats: event.formats
        .filter((format) => isListedFormat(format) && format.date >= monday && format.date <= sunday)
        .sort((left, right) => right.distanceKm - left.distanceKm || left.raceId.localeCompare(right.raceId)),
    }))
    .filter((event) => event.formats.length > 0)
    .sort((left, right) =>
      Number(Boolean(left.abroad)) - Number(Boolean(right.abroad))
      || right.formats.length - left.formats.length
      || right.formats[0].distanceKm - left.formats[0].distanceKm
      || left.name.localeCompare(right.name, "fr")
      || left.eventId.localeCompare(right.eventId));
};

const kmText = (km: number) => formatNumber(km, km < 10 && !Number.isInteger(km) ? 1 : 0);

/**
 * « 160 · 80 · 46 KM » with `more` distances left out (the three longest beyond four distances),
 * « 60 KM · D+ 3 580 M » for a single format, then a short location when everything is shown and it fits.
 */
export const plankCotes = (event: WeekEvent): { cotes: string; more: number } => {
  const distances = Array.from(new Set(event.formats.map((format) => kmText(format.distanceKm))));
  const shown = distances.length > PLANK_DISTANCES_MAX ? distances.slice(0, PLANK_DISTANCES_MAX - 1) : distances;
  const more = distances.length - shown.length;
  let cotes = `${shown.join(" · ")} KM`;
  const single = event.formats.length === 1 ? event.formats[0] : null;
  if (single && single.elevationGainM !== null && single.elevationGainM > 0) cotes += ` · D+ ${formatNumber(single.elevationGainM)} M`;
  const location = event.location ? upper(event.location) : null;
  if (more === 0 && location && location.length <= 14 && cotes.length + location.length + 3 <= 28) cotes += ` · ${location}`;
  return { cotes, more };
};

/** « SAM. 5 DÉC. », « SAM. 5 + DIM. 6 DÉC. » for two days, « VEN. 4 → DIM. 6 DÉC. » from three days on. */
export const eventDaysLabel = (dates: string[]) => {
  const days = Array.from(new Set(dates.map((date) => date.slice(0, 10)))).sort();
  const first = days[0];
  const last = days[days.length - 1];
  if (days.length === 1) return formatWeekdayDayMonth(first);
  const head = first.slice(0, 7) === last.slice(0, 7) ? formatWeekdayDay(first) : formatWeekdayDayMonth(first);
  return `${head} ${days.length === 2 ? "+" : "→"} ${formatWeekdayDayMonth(last)}`;
};

/** One row per event, in the given order: an event on several days is listed once, with its days. */
export const buildWeekRows = (events: WeekEvent[]): WeekRow[] =>
  events.map((event) => {
    const seen = new Set<string>();
    const tiles = event.formats.flatMap((format) => {
      const km = `${kmText(format.distanceKm)} KM`;
      if (seen.has(km)) return [];
      seen.add(km);
      return [{ km, dplus: format.elevationGainM !== null && format.elevationGainM > 0 ? `D+ ${formatNumber(format.elevationGainM)} M` : null }];
    });
    return {
      name: event.name,
      meta: event.location ? upper(event.location) : null,
      days: eventDaysLabel(event.formats.map((format) => format.date)),
      tiles: tiles.slice(0, ROW_TILES_MAX),
      moreTiles: Math.max(0, tiles.length - ROW_TILES_MAX),
    };
  });

/** Tall rows up to 3 events, regular up to 5, compact (no D+ line) up to LIST_ROWS_MAX. */
export const weekDensity = (count: number): WeekDensity => (count <= 3 ? "tall" : count <= 5 ? "regular" : "compact");

/** Height of `count` rows of a density with their gaps (and the « + N » line when events are left out). */
export const weekListHeight = (count: number, density: WeekDensity, more: number) =>
  count * WEEK_ROW_HEIGHT[density] + Math.max(0, count - 1) * WEEK_ROW_GAP[density] + (more > 0 ? WEEK_MORE_LINE_HEIGHT : 0);

/**
 * Overflow rule: at most LIST_ROWS_MAX events in priority order; every other event is counted in
 * `more`. Rows have a fixed height per density, so the list always fits.
 */
export const paginateWeek = (events: WeekEvent[]) => {
  const listed = events.slice(0, LIST_ROWS_MAX);
  return { rows: buildWeekRows(listed), density: weekDensity(listed.length), more: events.length - listed.length };
};

const isWeekendDay = (day: string) => {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
};

/** The snapshot of one week (Monday `monday`), or null when no race is listed. */
export const buildWeekSnapshot = (events: WeekEvent[], monday: string): WeekSnapshot | null => {
  const selected = selectWeekEvents(events, monday);
  if (!selected.length) return null;
  const range = formatWeekRange(monday, addDays(monday, 6));
  const { rows, density, more } = paginateWeek(selected);
  const allWeekend = selected.every((event) => event.formats.every((format) => isWeekendDay(format.date)));
  const count = selected.length;
  return {
    series: "week",
    range,
    subtitle: `SEMAINE ${isoWeekNumber(monday)} · ${count} ${count > 1 ? "COURSES" : "COURSE"}${allWeekend ? " · TOUT SE JOUE LE WEEK-END" : ""}`,
    label: `LA SEMAINE QUI VIENT · ${range}`,
    planks: selected.slice(0, COVER_PLANKS_MAX).map((event, index) => ({
      name: event.name,
      ...plankCotes(event),
      side: index % 2 === 0 ? "right" : "left",
    })),
    density,
    rows,
    more,
    eventCount: count,
  };
};
