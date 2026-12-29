import type { PlanRow } from '../components/plans/types';
import { getRacePickerLabel } from '../components/plans/plansHelpers';
import { getCatalogEventEndDate, isCatalogEventPast, parseCatalogDate } from './catalogVisibility';
import { isDemoRaceEventId } from './demoRace';
import { parseLocalizedDecimal } from './displayFormat';
import { computePlanTimes, type RaceResult } from './raceResult';
import {
  estimateRaceMovingMinutes,
  flatPaceFromRating,
  MAX_FLAT_PACE_MIN_PER_KM,
  MIN_FLAT_PACE_MIN_PER_KM,
  RATING_MAX,
  RATING_MIN,
  solveFlatPace,
} from './raceResultShared';

/** Stored status. A finished race is not a status: it is read from its result. */
export type SeasonStatus = 'interested' | 'to_register' | 'registered';
export const SEASON_STATUSES: readonly SeasonStatus[] = ['interested', 'to_register', 'registered'];

export type SeasonFormat = {
  id: string;
  name: string;
  race_date: string | null;
  distance_km: number | null;
  elevation_gain_m: number | null;
  elevation_loss_m: number | null;
  is_live?: boolean | null;
  racebook_is_live?: boolean | null;
  racebook_preview_is_visible?: boolean | null;
  participation_mode?: string | null;
};

export type SeasonEvent = {
  id: string;
  name: string;
  location: string | null;
  race_date: string | null;
  website_url?: string | null;
  races: SeasonFormat[] | null;
};

/** A row of `user_season_races`; `races` is null when the race left the catalog or is hidden. */
/** One main goal, several secondary ones, the rest are training races. */
export type SeasonGoalLevel = 'main' | 'secondary' | 'training';
export const SEASON_GOAL_LEVELS: readonly SeasonGoalLevel[] = ['main', 'secondary', 'training'];

export type SeasonRow = {
  id: string;
  race_id: string | null;
  /** Set when an admin linked the race the runner had typed to its new catalog event. */
  event_id?: string | null;
  status: SeasonStatus;
  is_goal: boolean;
  /** Missing in a list cached before the levels existed. */
  is_secondary_goal?: boolean;
  race_name: string | null;
  event_name: string;
  race_date: string | null;
  location: string | null;
  distance_km: number | null;
  elevation_gain_m: number | null;
  race_request_id: number | null;
  races: (SeasonFormat & { event_id: string | null }) | null;
};

export type SeasonTime =
  | { kind: 'result'; minutes: number }
  | { kind: 'plan'; minutes: number }
  | { kind: 'estimate'; minutes: number }
  /** The course is known, the pace of the runner is not. */
  | { kind: 'missing-pace' }
  | { kind: 'missing-distance' }
  /** No distance, no elevation, or a relay: one runner's pace says nothing about it. */
  | { kind: 'unknown' };

export type SeasonItem = {
  key: string;
  eventId: string | null;
  raceId: string | null;
  row: SeasonRow | null;
  title: string;
  /** Name of the format when it says more than its distance. */
  formatName: string | null;
  date: string | null;
  location: string | null;
  distanceKm: number | null;
  elevationGainM: number | null;
  elevationLossM: number | null;
  /** Null when the runner only has a plan: neither a favorite nor a declared status. */
  status: SeasonStatus | null;
  isFavorite: boolean;
  isGoal: boolean;
  goalLevel: SeasonGoalLevel;
  isPast: boolean;
  isInCatalog: boolean;
  hasRacebook: boolean;
  websiteUrl: string | null;
  plan: PlanRow | null;
  otherPlans: PlanRow[];
  /** Formats the runner may choose; empty for a race outside the catalog. */
  formats: SeasonFormat[];
  result: RaceResult | null;
  time: SeasonTime;
};

export type Season = {
  upcoming: SeasonItem[];
  /** Latest race run, shown right above "today". */
  lastPast: SeasonItem | null;
  /** Every older race, latest first. */
  olderPast: SeasonItem[];
};

export type SeasonInput = {
  plans: readonly PlanRow[];
  events: readonly SeasonEvent[];
  rows: readonly SeasonRow[];
  favoriteEventIds: readonly string[];
  results: readonly RaceResult[];
  flatPaceMinPerKm: number | null;
  now?: Date;
};

const ESTIMATE_STEP_MINUTES = 5;

function positive(value: number | string | null | undefined): number | null {
  const parsed = value == null || value === '' ? Number.NaN : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/** The pace of the runner, or the one their UTMB index gives while no pace is known. */
export function resolveSeasonFlatPace(profile: {
  comfortable_flat_pace_min_per_km?: number | string | null;
  utmb_index?: number | string | null;
  itra_index?: number | string | null;
} | null): number | null {
  const pace = positive(profile?.comfortable_flat_pace_min_per_km);
  if (pace) return pace;
  const rating = positive(profile?.utmb_index) ?? positive(profile?.itra_index);
  return rating ? flatPaceFromRating(rating) : null;
}

export function estimateSeasonMinutes(
  course: { distanceKm: number | null; elevationGainM: number | null; elevationLossM?: number | null },
  flatPaceMinPerKm: number,
): number | null {
  if (!course.distanceKm || !course.elevationGainM) return null;
  const minutes = estimateRaceMovingMinutes(
    { distanceKm: course.distanceKm, elevationGainM: course.elevationGainM, elevationLossM: course.elevationLossM },
    flatPaceMinPerKm,
  );
  return Math.max(ESTIMATE_STEP_MINUTES, Math.round(minutes / ESTIMATE_STEP_MINUTES) * ESTIMATE_STEP_MINUTES);
}

/** Flat pace behind a race already run; null when the time does not fit the course. */
export function solveSeasonPace(course: { distanceKm: number; elevationGainM: number }, movingMinutes: number): number | null {
  const solution = solveFlatPace(movingMinutes, (pace) => estimateRaceMovingMinutes(course, pace));
  return solution.kind === 'solved' ? solution.paceMinPerKm : null;
}

function isFormatOpen(format: SeasonFormat, now: Date) {
  return format.is_live !== false
    && format.racebook_preview_is_visible !== false
    && !isCatalogEventPast(format.race_date, now);
}

function sortFormats(formats: readonly SeasonFormat[]) {
  return [...formats].sort(
    (left, right) => Number(right.distance_km ?? 0) - Number(left.distance_km ?? 0) || left.name.localeCompare(right.name),
  );
}

/** Formats still to come, longest first. */
export function listOpenFormats(event: Pick<SeasonEvent, 'races'>, now = new Date()): SeasonFormat[] {
  return sortFormats((event.races ?? []).filter((format) => isFormatOpen(format, now)));
}

function hasPublishedRacebook(format: SeasonFormat | null) {
  return format?.is_live !== false
    && format?.racebook_is_live === true
    && format.racebook_preview_is_visible !== false;
}

/** "60 km" says nothing more than the distance; "La Traversée" does. */
export function getSeasonFormatName(formatName: string | null | undefined, eventName: string): string | null {
  const name = formatName?.trim();
  if (!name) return null;
  const label = getRacePickerLabel(name, eventName).trim();
  if (label.toLowerCase() === eventName.trim().toLowerCase()) return null;
  return /^\d+([.,]\d+)?\s*(km|k)$/i.test(label) ? null : label;
}

function planDate(plan: PlanRow) {
  return plan.races?.race_date ?? null;
}

function comparePlans(left: PlanRow, right: PlanRow) {
  return right.updated_at.localeCompare(left.updated_at) || left.id.localeCompare(right.id);
}

const STATUS_RANK: Record<SeasonStatus, number> = { registered: 0, to_register: 1, interested: 2 };

function compareRows(left: SeasonRow, right: SeasonRow) {
  return Number(right.is_goal) - Number(left.is_goal)
    || Number(right.is_secondary_goal ?? false) - Number(left.is_secondary_goal ?? false)
    || STATUS_RANK[left.status] - STATUS_RANK[right.status]
    || left.id.localeCompare(right.id);
}

type Group = { eventId: string | null; rows: SeasonRow[]; plans: PlanRow[] };

/**
 * Everything the runner has on this phone or account, as one dated list: hearts, planned races, plans and
 * results. One entry per event and year, or one per format when the runner planned several of them.
 * The demo race is left out: its date moves to today every day, so it would always be the next race.
 */
export function buildSeason({
  plans,
  events,
  rows,
  favoriteEventIds,
  results,
  flatPaceMinPerKm,
  now = new Date(),
}: SeasonInput): Season {
  const eventById = new Map(events.map((event) => [event.id, event]));
  const favorites = new Set(favoriteEventIds);
  const resultByRace = new Map(results.map((result) => [result.raceId, result]));
  const formatById = new Map(events.flatMap((event) => (event.races ?? []).map((format) => [format.id, format] as const)));

  const groups = new Map<string, Group>();
  const addTo = (key: string, eventId: string | null, change: (group: Group) => void) => {
    const group = groups.get(key) ?? { eventId, rows: [], plans: [] };
    change(group);
    groups.set(key, group);
  };
  const yearKey = (eventId: string, date: string | null) =>
    `event:${eventId}:${date ? (isCatalogEventPast(date, now) ? date.slice(0, 4) : 'next') : 'next'}`;

  for (const row of rows) {
    const eventId = row.races?.event_id ?? row.event_id ?? null;
    if (isDemoRaceEventId(eventId)) continue;
    const key = eventId
      ? yearKey(eventId, row.races?.race_date ?? row.race_date)
      : row.race_id ? `race:${row.race_id}` : `season:${row.id}`;
    addTo(key, eventId, (group) => group.rows.push(row));
  }
  for (const plan of plans) {
    if (!plan.race_id) continue;
    const eventId = plan.races?.race_events?.id ?? null;
    if (isDemoRaceEventId(eventId)) continue;
    addTo(eventId ? yearKey(eventId, planDate(plan)) : `race:${plan.race_id}`, eventId, (group) => group.plans.push(plan));
  }
  for (const eventId of favorites) {
    const event = eventById.get(eventId);
    if (!event || isDemoRaceEventId(eventId)) continue;
    const isPast = isCatalogEventPast(getCatalogEventEndDate({ race_date: event.race_date, races: event.races }), now);
    const alreadyListed = isPast
      ? [...groups.values()].some((group) => group.eventId === eventId)
      : groups.has(`event:${eventId}:next`);
    if (!alreadyListed) addTo(isPast ? `event:${eventId}:past` : `event:${eventId}:next`, eventId, () => undefined);
  }

  const items: SeasonItem[] = [];
  const pushItem = (key: string, group: Group, row: SeasonRow | null, groupPlans: PlanRow[]) => {
    const event = group.eventId ? eventById.get(group.eventId) ?? null : null;
    const ordered = [...groupPlans].sort(comparePlans);
    const openFormats = event ? listOpenFormats(event, now) : [];
    const chosenRaceId = row?.race_id ?? ordered[0]?.race_id ?? null;
    const plan = chosenRaceId ? ordered.find((candidate) => candidate.race_id === chosenRaceId) ?? null : null;
    // A heart on an event with a single format needs no question.
    const onlyFormat = !chosenRaceId && openFormats.length === 1 ? openFormats[0] : null;
    const format = (chosenRaceId ? formatById.get(chosenRaceId) ?? row?.races ?? null : null) ?? onlyFormat;
    const raceId = chosenRaceId ?? onlyFormat?.id ?? null;
    const title = event?.name ?? plan?.races?.race_events?.name ?? row?.event_name ?? plan?.races?.name ?? plan?.name ?? '';
    const date = format?.race_date
      ?? row?.race_date
      ?? (plan ? planDate(plan) : null)
      ?? openFormats.map((candidate) => candidate.race_date).filter((value): value is string => Boolean(value)).sort()[0]
      ?? (event ? getCatalogEventEndDate({ race_date: event.race_date, races: event.races }) : null);
    const isFavorite = group.eventId ? favorites.has(group.eventId) : false;
    const isPast = isCatalogEventPast(date, now);
    const needsDistance = !raceId && !isPast && openFormats.length > 1;
    // The distance typed before the race was in the catalog is none of its formats: it is asked again.
    const typed = needsDistance ? null : row;
    const distanceKm = positive(plan?.planner_values?.raceDistanceKm) ?? positive(format?.distance_km) ?? positive(typed?.distance_km);
    const elevationGainM = positive(plan?.planner_values?.elevationGain)
      ?? positive(format?.elevation_gain_m)
      ?? positive(typed?.elevation_gain_m);
    const elevationLossM = positive(format?.elevation_loss_m);
    const result = raceId ? resultByRace.get(raceId) ?? null : null;

    let time: SeasonTime = { kind: 'unknown' };
    if (result?.finishMinutes != null) time = { kind: 'result', minutes: result.finishMinutes };
    else if (plan && positive(plan.planner_values?.raceDistanceKm)) {
      time = { kind: 'plan', minutes: Math.round(computePlanTimes(plan).totalMinutes) };
    } else if (needsDistance) time = { kind: 'missing-distance' };
    else if (distanceKm && elevationGainM && !isPast && format?.participation_mode !== 'relay') {
      const minutes = flatPaceMinPerKm
        ? estimateSeasonMinutes({ distanceKm, elevationGainM, elevationLossM }, flatPaceMinPerKm)
        : null;
      time = minutes ? { kind: 'estimate', minutes } : { kind: 'missing-pace' };
    }

    items.push({
      key,
      eventId: group.eventId,
      raceId,
      row,
      title,
      formatName: getSeasonFormatName(format?.name ?? plan?.races?.name ?? row?.race_name, title),
      date,
      location: event?.location ?? row?.location ?? null,
      distanceKm,
      elevationGainM,
      elevationLossM,
      // A planned race whose heart was removed keeps its plan, without the "favorite" tape.
      status: row && (row.status !== 'interested' || isFavorite || ordered.length === 0)
        ? row.status
        : isFavorite ? 'interested' : null,
      isFavorite,
      isGoal: row?.is_goal ?? false,
      goalLevel: row?.is_goal ? 'main' : row?.is_secondary_goal ? 'secondary' : 'training',
      isPast,
      isInCatalog: Boolean(raceId && (format || plan?.races)) || Boolean(event),
      // A plan always led to the livret of its race: it still does.
      hasRacebook: hasPublishedRacebook(format) || Boolean(plan?.race_id && plan.races?.race_events),
      websiteUrl: event?.website_url ?? null,
      plan,
      otherPlans: ordered.filter((candidate) => candidate !== plan),
      formats: openFormats,
      result,
      time,
    });
  };

  for (const [key, group] of groups) {
    if (group.rows.length <= 1) {
      pushItem(key, group, group.rows[0] ?? null, group.plans);
      continue;
    }
    // Several formats of one weekend: one bib each, unrelated plans stay with the first one.
    const sortedRows = [...group.rows].sort(compareRows);
    const plannedRaceIds = new Set(sortedRows.map((row) => row.race_id));
    sortedRows.forEach((row, index) => pushItem(
      `${key}:${row.id}`,
      group,
      row,
      group.plans.filter((plan) => plan.race_id === row.race_id || (index === 0 && !plannedRaceIds.has(plan.race_id))),
    ));
  }

  const dayOf = (item: SeasonItem) => (item.date ? parseCatalogDate(item.date)?.getTime() ?? null : null);
  const upcoming = items
    .filter((item) => !item.isPast)
    .sort((left, right) => (dayOf(left) ?? Number.MAX_SAFE_INTEGER) - (dayOf(right) ?? Number.MAX_SAFE_INTEGER)
      || left.title.localeCompare(right.title));
  const past = items
    .filter((item) => item.isPast)
    .sort((left, right) => (dayOf(right) ?? 0) - (dayOf(left) ?? 0) || left.title.localeCompare(right.title));

  return { upcoming, lastPast: past[0] ?? null, olderPast: past.slice(1) };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days until the race: 0 on race day. */
export function countDaysUntil(date: string | null, now = new Date()): number | null {
  const parsed = date ? parseCatalogDate(date) : null;
  if (!parsed) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parsed.getTime() - today.getTime()) / DAY_MS);
}

export type SeasonAction = 'choose-distance' | 'estimate' | 'prepare' | 'plan' | null;

/** The one thing to do on a race, in the order that makes the next one possible. */
export function resolveSeasonAction(item: SeasonItem): SeasonAction {
  if (item.plan) return 'plan';
  if (item.isPast) return null;
  if (item.time.kind === 'missing-distance') return 'choose-distance';
  if (item.time.kind === 'missing-pace') return 'estimate';
  // Without a distance and an elevation, or outside the catalog, no plan can be created.
  return item.isInCatalog && item.raceId && item.distanceKm && item.elevationGainM ? 'prepare' : null;
}

export type SeasonAnswerKind = 'pace' | 'rating' | 'race';

export type SeasonAnswerFields = {
  paceMinutes: string;
  paceSeconds: string;
  ratingSource: 'utmb' | 'itra';
  utmb: string;
  itra: string;
  distance: string;
  elevation: string;
  hours: string;
  minutes: string;
};

export type ParsedSeasonAnswer = {
  flatPaceMinPerKm: number;
  source: 'pace' | 'utmb' | 'itra' | 'past_race';
  rating?: { source: 'utmb' | 'itra'; value: number };
};

function wholeNumber(value: string): number | null {
  return /^\d+$/.test(value.trim()) ? Number(value) : null;
}

/** What the runner typed, as one flat pace; null while it is incomplete or out of range. */
export function parseSeasonAnswer(kind: SeasonAnswerKind, fields: SeasonAnswerFields): ParsedSeasonAnswer | null {
  if (kind === 'pace') {
    const minutes = wholeNumber(fields.paceMinutes);
    const seconds = fields.paceSeconds.trim() ? wholeNumber(fields.paceSeconds) : 0;
    if (minutes === null || seconds === null || seconds > 59) return null;
    const pace = minutes + seconds / 60;
    return pace >= MIN_FLAT_PACE_MIN_PER_KM && pace <= MAX_FLAT_PACE_MIN_PER_KM
      ? { flatPaceMinPerKm: pace, source: 'pace' }
      : null;
  }
  if (kind === 'rating') {
    const value = wholeNumber(fields[fields.ratingSource]);
    if (value === null || value < RATING_MIN || value > RATING_MAX) return null;
    const pace = flatPaceFromRating(value);
    // A whole second per km, as the app displays it.
    return pace
      ? { flatPaceMinPerKm: Math.round(pace * 60) / 60, source: fields.ratingSource, rating: { source: fields.ratingSource, value } }
      : null;
  }
  const distanceKm = parseLocalizedDecimal(fields.distance);
  const elevationGainM = wholeNumber(fields.elevation);
  const hours = fields.hours.trim() ? wholeNumber(fields.hours) : 0;
  const minutes = fields.minutes.trim() ? wholeNumber(fields.minutes) : 0;
  if (!distanceKm || distanceKm <= 0 || elevationGainM === null || hours === null || minutes === null || minutes > 59) return null;
  const pace = solveSeasonPace({ distanceKm, elevationGainM }, hours * 60 + minutes);
  return pace ? { flatPaceMinPerKm: pace, source: 'past_race' } : null;
}
