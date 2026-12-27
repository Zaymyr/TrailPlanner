import { clockToMinutes, parseOrganizerCutoff } from "@trailplanner/shared";

const DAY_MINUTES = 24 * 60;
/** « 17:00 → 23:59 » and « 31 h » are the same limit. */
const CLOCK_TOLERANCE_MINUTES = 5;

const DURATION = String.raw`(\d{1,3})\s*h(?:eures?)?\s*(\d{2})?(?!\d)`;
/** « 66 h max », « 39 h 45 maximum » ; « Temps maximum : 31 h », « temps limite 21h15 ». */
const MAXIMUM_TIME_PATTERNS = [
  new RegExp(String.raw`${DURATION}\s*max`, "g"),
  new RegExp(String.raw`\b(?:temps|duree)\s+(?:max[a-z]*|limite)\s*:?\s*(?:de\s+)?${DURATION}`, "g"),
];

/**
 * Day of a finish cutoff written without it, counted from the race date, when the organizer's note
 * also gives the maximum time: « 16:00 » after a start at 22:00 with « 66 h max » is on J+3, not on
 * the next day. A duration that does not end at that clock (an intermediate cutoff, a typing error)
 * is ignored: null, like without a note.
 */
export function readFinishCutoffDay(
  startTime: string | null,
  finishCutoff: string | null | undefined,
  note: string | null | undefined,
): number | null {
  const start = clockToMinutes(startTime);
  const finish = parseOrganizerCutoff(finishCutoff);
  if (start === null || !finish || finish.date || !note) return null;

  const text = note.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const sameDayMinutes = finish.minuteOfDay - start;
  for (const pattern of MAXIMUM_TIME_PATTERNS) {
    for (const [, hours, minutes] of text.matchAll(pattern)) {
      const maximumMinutes = Number(hours) * 60 + Number(minutes ?? 0);
      const limit = sameDayMinutes + Math.round((maximumMinutes - sameDayMinutes) / DAY_MINUTES) * DAY_MINUTES;
      if (limit > 0 && Math.abs(limit - maximumMinutes) <= CLOCK_TOLERANCE_MINUTES) {
        return Math.floor((start + limit) / DAY_MINUTES);
      }
    }
  }
  return null;
}
