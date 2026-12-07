import { addDays, getEditionKey, getFormatDate } from "../reel-planner";

/**
 * Weekly slots of « La course du lundi » (pure): one reel every Monday at the automation publish
 * time, about one race. Rules: docs/05-integrations/lundi-reel.md (« Planning »). Dates are Paris
 * days `YYYY-MM-DD`.
 */

/** Weekday of the series (0 = Sunday, as `Date.getUTCDay`). */
export const LUNDI_WEEKDAY = 1;
/** How far ahead slots are planned. */
export const LUNDI_HORIZON_DAYS = 21;
/**
 * Weeks searched for a race, from the slot's own week: the race of the week first (its forecast
 * exists), then the nearest later week that has one, so a quiet week still gets its Monday.
 */
export const LUNDI_LOOKAHEAD_WEEKS = 6;

const TEAM_FORMAT_PATTERN = /relais|relay|\bduo|team|[ée]quipe|marche|rando|walk|nordique/i;

export type LundiFormat = {
  raceId: string;
  name: string;
  distanceKm: number;
  elevationGainM: number | null;
  isLive: boolean;
  participationMode: string | null;
  raceDate: string | null;
  editionStartDate: string | null;
  eventDate: string | null;
  eventId: string | null;
  editionId: string | null;
  eventName: string | null;
  /** Outside France: picked after the French races of the same week. */
  abroad: boolean;
};

/** Slots no longer recomputed (in flight, done, excluded, failed). */
export type LundiLockedSlot = {
  plannedPublishDate: string;
  status: "generating" | "rendering" | "drafted" | "scheduled" | "skipped" | "failed";
  editionKey: string | null;
};

/** A slot whose race the admin chose: the planner keeps it. */
export type LundiPinnedSlot = { plannedPublishDate: string; raceId: string; editionKey: string | null; raceName: string | null };

export type LundiSlotReason = "too_late" | "no_candidate" | "occupied";

export type LundiSlot = {
  plannedPublishDate: string;
  status: "planned" | "skipped";
  reason: LundiSlotReason | null;
  raceId: string | null;
  editionKey: string | null;
  raceName: string | null;
};

export type LundiPlanOptions = {
  today: string;
  leadDays: number;
  enabled: boolean;
  /** Paris days already taken by another publication (locked reel items, posts scheduled by hand). */
  occupiedDates: string[];
  /** Races that already have a « course du lundi » reel (render not failed) in the duplicate window. */
  coveredRaceIds: string[];
  pinned: LundiPinnedSlot[];
};

const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** Mondays from `today` (included) to the horizon. */
export const lundiSlotDays = (today: string, horizonDays = LUNDI_HORIZON_DAYS) => {
  const days: string[] = [];
  for (let offset = 0; offset <= horizonDays; offset += 1) {
    const day = addDays(today, offset);
    if (weekdayOf(day) === LUNDI_WEEKDAY) days.push(day);
  }
  return days;
};

/**
 * A live solo format with a distance and a D+: without the D+ the reel loses its elevation, time
 * and difficulty chapters, so the planner never picks such a format by itself.
 */
export const isLundiCandidate = (format: LundiFormat) =>
  format.isLive
  && format.participationMode !== "relay"
  && !TEAM_FORMAT_PATTERN.test(format.name)
  && Number.isFinite(format.distanceKm)
  && format.distanceKm > 0
  && format.elevationGainM !== null
  && format.elevationGainM > 0;

export type LundiPick = { format: LundiFormat; date: string; editionKey: string; weekOffset: number };

/**
 * The race of a Monday. The first week (from the slot's own) that has a candidate wins; inside a
 * week the events are ordered like « La semaine qui vient » (France first, more formats, the
 * longest format, then the event key) and the event is told through its longest format. An edition
 * already used by another slot or already covered by a reel of the series is never picked again.
 */
export const pickLundiRace = (slotDay: string, formats: LundiFormat[], usedEditions: Set<string>): LundiPick | null => {
  const dated = formats.flatMap((format) => {
    const date = getFormatDate(format);
    if (!date || !isLundiCandidate(format)) return [];
    const editionKey = getEditionKey(format);
    return usedEditions.has(editionKey) ? [] : [{ format, date, editionKey }];
  });
  for (let weekOffset = 0; weekOffset < LUNDI_LOOKAHEAD_WEEKS; weekOffset += 1) {
    const from = addDays(slotDay, weekOffset * 7);
    const to = addDays(from, 6);
    const events = new Map<string, Array<(typeof dated)[number]>>();
    dated.forEach((entry) => {
      if (entry.date < from || entry.date > to) return;
      const key = entry.format.eventId ?? `race:${entry.format.raceId}`;
      events.set(key, [...(events.get(key) ?? []), entry]);
    });
    const ranked = Array.from(events.entries()).map(([key, entries]) => ({
      key,
      count: entries.length,
      best: [...entries].sort((left, right) => right.format.distanceKm - left.format.distanceKm || left.format.raceId.localeCompare(right.format.raceId))[0],
    })).sort((left, right) =>
      Number(left.best.format.abroad) - Number(right.best.format.abroad)
      || right.count - left.count
      || right.best.format.distanceKm - left.best.format.distanceKm
      || left.key.localeCompare(right.key));
    if (ranked[0]) return { ...ranked[0].best, weekOffset };
  }
  return null;
};

const LOCKED_USING_EDITION = new Set(["generating", "rendering", "drafted", "scheduled"]);

/** « UTMB · 100M » when the format name does not already carry its event. */
export const lundiRaceName = (format: Pick<LundiFormat, "name" | "eventName">) =>
  format.eventName && format.eventName !== format.name && !format.name.includes(format.eventName) ? `${format.eventName} · ${format.name}` : format.name;

/**
 * The Mondays of the horizon when the series is on. Locked slots keep their state and their edition
 * counts as used; a pinned slot keeps the race the admin chose, even inside the lead time. A free
 * slot is planned with its race; it is skipped when its day is taken by another publication, when
 * no race fits, or when it is closer than the generation lead time.
 */
export const planLundiReels = (formats: LundiFormat[], locked: LundiLockedSlot[], options: LundiPlanOptions): LundiSlot[] => {
  if (!options.enabled) return [];
  const minDay = addDays(options.today, options.leadDays);
  const occupied = new Set(options.occupiedDates.map((day) => day.slice(0, 10)));
  const lockedDays = new Set(locked.map((slot) => slot.plannedPublishDate));
  const pinnedByDay = new Map(options.pinned.map((slot) => [slot.plannedPublishDate, slot]));
  const covered = new Set(options.coveredRaceIds);
  const usedEditions = new Set<string>([
    ...locked.filter((slot) => slot.editionKey && LOCKED_USING_EDITION.has(slot.status)).map((slot) => slot.editionKey as string),
    ...formats.filter((format) => covered.has(format.raceId)).map((format) => getEditionKey(format)),
    ...options.pinned.flatMap((slot) => (slot.editionKey ? [slot.editionKey] : [])),
  ]);
  const slots: LundiSlot[] = [];
  for (const day of lundiSlotDays(options.today)) {
    if (lockedDays.has(day)) continue;
    const pinned = pinnedByDay.get(day) ?? null;
    const base = { plannedPublishDate: day, raceId: pinned?.raceId ?? null, editionKey: pinned?.editionKey ?? null, raceName: pinned?.raceName ?? null };
    // A race chosen by hand is still generated inside the lead time: the admin asked for it.
    if (day < minDay && !pinned) {
      slots.push({ ...base, status: "skipped", reason: "too_late" });
      continue;
    }
    if (occupied.has(day)) {
      slots.push({ ...base, status: "skipped", reason: "occupied" });
      continue;
    }
    if (pinned) {
      slots.push({ ...base, status: "planned", reason: null });
      continue;
    }
    const picked = pickLundiRace(day, formats, usedEditions);
    if (!picked) {
      slots.push({ ...base, status: "skipped", reason: "no_candidate" });
      continue;
    }
    usedEditions.add(picked.editionKey);
    slots.push({ ...base, status: "planned", reason: null, raceId: picked.format.raceId, editionKey: picked.editionKey, raceName: lundiRaceName(picked.format) });
  }
  return slots;
};
