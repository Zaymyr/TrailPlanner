import { clockToMinutes, parseOrganizerCutoff } from "@trailplanner/shared";

import { parseOrganizerAidStationDetails, type parseOrganizerRaceDetails } from "./organizer-dashboard-details";

/** Provenance keys written by catalogue imports, on `schedule` or on an aid station. */
const EDITION_KEYS = ["sourceEdition", "source_edition", "edition", "edition_year"] as const;
/** Notes that say the cutoffs are unknown: no answer is better than a vague one. */
const UNCONFIRMED_NOTE = /publiée|à confirmer|à vérifier|à venir|en élaboration/i;
/** No cutoff asks for this average: a faster one means the clock is on a later, unstated day. */
const MAX_CUTOFF_SPEED_KMH = 12;

type ParsedSchedule = ReturnType<typeof parseOrganizerRaceDetails>["schedule"];

export type CatalogueSchedule = Pick<
  ParsedSchedule,
  "startTime" | "finishCutoffTime" | "finishCutoffDayOffset" | "cutoffNote"
>;

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const yearsIn = (value: string): string[] => value.match(/\b20\d{2}\b/g) ?? [];

const isConfirmedForYear = (details: Record<string, unknown>, raceYear: string | null) =>
  details.provisional !== true
  && EDITION_KEYS.every((key) => {
    const edition = details[key];
    return edition === undefined || edition === null || (raceYear !== null && String(edition).includes(raceYear));
  });

const isFinishDayAmbiguous = (schedule: ParsedSchedule, distanceKm: number | null) => {
  const start = clockToMinutes(schedule.startTime);
  const finish = parseOrganizerCutoff(schedule.finishCutoffTime);
  if (schedule.finishCutoffDayOffset !== null || start === null || !finish || finish.date || !distanceKm) return false;
  const sameDayMinutes = finish.minuteOfDay - start;
  return sameDayMinutes > 0 && distanceKm / (sameDayMinutes / 60) > MAX_CUTOFF_SPEED_KMH;
};

/**
 * Start and finish cutoff of a format without a published Livret, read from the catalogue. Only for
 * an event no organizer ever managed (checked by the caller). Null when the stored schedule is
 * provisional or comes from another edition.
 */
export function readCatalogueSchedule(
  rawRaceDetails: unknown,
  schedule: ParsedSchedule,
  race: { date: string | null; distanceKm: number | null },
): CatalogueSchedule | null {
  const raceYear = race.date?.slice(0, 4) ?? null;
  if (!isConfirmedForYear(asRecord(asRecord(rawRaceDetails).schedule), raceYear)) return null;

  const note = schedule.cutoffNote;
  // « arrivée 19h00 (données 2026) »: the finish clock comes from the same older source.
  const isOlderCutoff = note !== null && yearsIn(note).some((year) => year !== raceYear);
  const showFinish = !isOlderCutoff && !isFinishDayAmbiguous(schedule, race.distanceKm);
  return {
    startTime: schedule.startTime,
    finishCutoffTime: showFinish ? schedule.finishCutoffTime : null,
    finishCutoffDayOffset: showFinish ? schedule.finishCutoffDayOffset : null,
    cutoffNote: note === null || isOlderCutoff || UNCONFIRMED_NOTE.test(note) ? null : note,
  };
}

/** Cutoff of one aid station under the same conditions, or null. */
export function readCatalogueStationCutoff(rawStationDetails: unknown, raceDate: string | null) {
  if (!isConfirmedForYear(asRecord(rawStationDetails), raceDate?.slice(0, 4) ?? null)) return null;
  const { cutoffTime, cutoffDayOffset } = parseOrganizerAidStationDetails(rawStationDetails);
  return cutoffTime ? { cutoffTime, cutoffDayOffset } : null;
}
