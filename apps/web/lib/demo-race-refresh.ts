import { serviceHeaders } from "./organizer";
import type { SupabaseServiceConfig } from "./supabase";
import { DEMO_EDITION_ID, DEMO_EVENT_ID } from "./demo-race";

/**
 * Keeps the Trail TST demonstration event on today's date so its Supporter
 * Guide and Livret coureur are always "live" for prospects (printed brochure
 * QR code, /organisateurs demo, in-app search). Only this fixed test event is
 * ever touched.
 */
export { DEMO_EDITION_ID, DEMO_EVENT_ID, isDemoRaceEventId } from "./demo-race";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A well-formed day that is also a real calendar date ("2026-13-01" matches the pattern but not the calendar). */
const isValidIsoDay = (value: unknown): value is string =>
  typeof value === "string" && ISO_DAY.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`));

/** Calendar day in France, where the demo event takes place. */
export function parisIsoDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Moves every dated programme entry to `day`; entries without a date are kept as they are. */
export function shiftProgrammeDates(programme: unknown, day: string): unknown {
  if (!Array.isArray(programme)) return programme;
  return programme.map((entry) =>
    entry && typeof entry === "object" && !Array.isArray(entry) && typeof (entry as { date?: unknown }).date === "string"
      ? { ...(entry as Record<string, unknown>), date: day }
      : entry,
  );
}

const DAY_MS = 86_400_000;
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const addDays = (isoDay: string, days: number) => new Date(Date.parse(`${isoDay}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * Moves the bib pickup slots so the last pickup day lands on `day` (the race day), keeping the gaps
 * between slots: an eve pickup stays on the eve. Slots without a valid date are kept as they are.
 * Idempotent once the last slot is on `day`.
 */
export function shiftBibPickupSlots(bibPickup: unknown, day: string): unknown {
  if (!isRecord(bibPickup) || !Array.isArray(bibPickup.locations)) return bibPickup;
  const slotDates = bibPickup.locations.flatMap((location) =>
    isRecord(location) && Array.isArray(location.slots)
      ? location.slots.flatMap((slot) => (isRecord(slot) && isValidIsoDay(slot.date) ? [slot.date] : []))
      : []);
  if (slotDates.length === 0) return bibPickup;
  const lastDay = slotDates.reduce((latest, date) => (date > latest ? date : latest));
  const offsetDays = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${lastDay}T00:00:00Z`)) / DAY_MS);
  if (offsetDays === 0) return bibPickup;
  return {
    ...bibPickup,
    locations: bibPickup.locations.map((location) =>
      isRecord(location) && Array.isArray(location.slots)
        ? {
            ...location,
            slots: location.slots.map((slot) =>
              isRecord(slot) && isValidIsoDay(slot.date) ? { ...slot, date: addDays(slot.date, offsetDays) } : slot),
          }
        : location),
  };
}

/** Every dated part of the event's organizer details that must follow the race day. */
export function shiftDemoOrganizerDetails(details: Record<string, unknown>, day: string): Record<string, unknown> {
  const next: Record<string, unknown> = { ...details };
  if ("programme" in details) next.programme = shiftProgrammeDates(details.programme, day);
  if ("bibPickup" in details) next.bibPickup = shiftBibPickupSlots(details.bibPickup, day);
  return next;
}

export type DemoRaceRefreshResult = { day: string; raceIds: string[]; moved: boolean };

type EditionRow = { id: string; event_id: string; edition_year: number; start_date: string; end_date: string };
type RaceRow = { id: string; race_date: string | null };
type EventRow = { organizer_details: Record<string, unknown> | null };

async function rest<T>(config: SupabaseServiceConfig, fetchImpl: typeof fetch, path: string, init?: { method: "PATCH"; body: unknown }): Promise<T> {
  const response = await fetchImpl(`${config.supabaseUrl}/rest/v1/${path}`, {
    method: init?.method ?? "GET",
    headers: { ...serviceHeaders(config, init ? "application/json" : ""), ...(init ? { Prefer: "return=minimal" } : {}) },
    body: init ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Demo race refresh failed on ${init?.method ?? "GET"} ${path.split("?")[0]}: ${await response.text()}`);
  return (init ? undefined : await response.json()) as T;
}

/**
 * Moves the demo edition, its formats, its programme and its bib pickup slots to `day`. Returns the
 * format ids so the caller republishes them; `moved` is false when everything
 * was already on `day`.
 */
export async function moveDemoRaceToDay(
  config: SupabaseServiceConfig,
  day: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DemoRaceRefreshResult> {
  if (!ISO_DAY.test(day)) throw new Error(`Invalid demo day: ${day}`);
  const [edition] = await rest<EditionRow[]>(config, fetchImpl, `race_event_editions?id=eq.${DEMO_EDITION_ID}&select=id,event_id,edition_year,start_date,end_date&limit=1`);
  if (!edition || edition.event_id !== DEMO_EVENT_ID) throw new Error("Demo edition not found for the demo event.");
  const races = await rest<RaceRow[]>(config, fetchImpl, `races?edition_id=eq.${DEMO_EDITION_ID}&event_id=eq.${DEMO_EVENT_ID}&select=id,race_date`);
  const raceIds = races.map((race) => race.id);
  const [event] = await rest<EventRow[]>(config, fetchImpl, `race_events?id=eq.${DEMO_EVENT_ID}&select=organizer_details&limit=1`);
  const details = event?.organizer_details ?? {};
  const shiftedDetails = shiftDemoOrganizerDetails(details, day);

  // The edition year must follow its start date (race_event_editions_start_year_check), otherwise
  // the narrowing write fails on 1 January and the demo stays on 31 December.
  const year = Number(day.slice(0, 4));
  const alreadyToday = edition.start_date === day && edition.end_date === day && edition.edition_year === year
    && races.every((race) => race.race_date === day)
    && JSON.stringify(shiftedDetails) === JSON.stringify(details);
  if (alreadyToday) return { day, raceIds, moved: false };

  // Formats must stay inside the edition range: widen it, move the formats, then narrow it.
  const editionPath = `race_event_editions?id=eq.${DEMO_EDITION_ID}&event_id=eq.${DEMO_EVENT_ID}`;
  await rest(config, fetchImpl, editionPath, {
    method: "PATCH",
    body: { start_date: edition.start_date < day ? edition.start_date : day, end_date: edition.end_date > day ? edition.end_date : day },
  });
  await rest(config, fetchImpl, `races?edition_id=eq.${DEMO_EDITION_ID}&event_id=eq.${DEMO_EVENT_ID}`, { method: "PATCH", body: { race_date: day } });
  await rest(config, fetchImpl, editionPath, { method: "PATCH", body: { edition_year: year, start_date: day, end_date: day } });

  // Re-read after the edition trigger mirrored its dates into the event, then move the programme and
  // the bib pickup slots in one write, only when one of them actually changes.
  const [mirrored] = await rest<EventRow[]>(config, fetchImpl, `race_events?id=eq.${DEMO_EVENT_ID}&select=organizer_details&limit=1`);
  const mirroredDetails = mirrored?.organizer_details ?? {};
  const shiftedMirrored = shiftDemoOrganizerDetails(mirroredDetails, day);
  if (JSON.stringify(shiftedMirrored) !== JSON.stringify(mirroredDetails)) {
    await rest(config, fetchImpl, `race_events?id=eq.${DEMO_EVENT_ID}`, { method: "PATCH", body: { organizer_details: shiftedMirrored } });
  }
  return { day, raceIds, moved: true };
}
