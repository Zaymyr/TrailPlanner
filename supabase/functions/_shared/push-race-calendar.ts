import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

import {
  buildFuelingReminderCopy,
  buildGearReminderCopy,
  buildNextRaceReminderCopy,
  buildSeasonReadyReminderCopy,
  isSeasonReadyDue,
  SEASON_READY_FIRST_DAY,
  selectSeasonReadyUsers,
  FUELING_MAX_DAYS_BEFORE,
  FUELING_MIN_DAYS_BEFORE,
  GEAR_MAX_DAYS_BEFORE,
  GEAR_MIN_DAYS_BEFORE,
  NEARBY_MAX_DAYS_AHEAD,
  NEARBY_MIN_DAYS_AHEAD,
  NEXT_RACE_MAX_DAYS_AFTER,
  NEXT_RACE_MAX_DISTANCE_KM,
  NEXT_RACE_MIN_DAYS_AFTER,
  type NextRaceCandidate,
  type NextRaceReference,
  type PastEventInterest,
  pickMiddleFormat,
  pickNextRace,
  raceDayWindow,
  readRequiredGearKeys,
  type ReminderLocale,
  selectPastEventInterests,
} from "./push-race-calendar-rules.ts";
import {
  buildRaceResultReminderCopy,
  chunkArray,
  FILTER_CHUNK_SIZE,
  getReminderRaceName,
  isIncompletePlan,
  isOlderThan,
  parisDay,
  RACE_RESULT_MAX_DAYS,
  RACE_RESULT_MIN_DAYS,
  type ReminderPlan,
  selectRaceResultPlans,
  UNFINISHED_PLAN_MIN_AGE_MS,
} from "./push-reminder-rules.ts";

/** Supabase's Data API caps every read at 1000 rows by default. */
export const READ_PAGE_SIZE = 500;
export const REMINDER_PLAN_COLUMNS = "id,user_id,name,updated_at,race_id";
export const REMINDER_RACE_COLUMNS = "name,race_date,distance_km,race_events(id,name)";

export type RaceCalendarKind = "race-fueling" | "race-gear" | "race-result" | "next-race" | "season-ready";

export type RaceCalendarReminder = {
  userId: string;
  kind: RaceCalendarKind;
  /** A message is sent once per event, whatever the number of formats a runner prepared. */
  eventId: string;
  raceId: string;
  raceDay: string;
  planId?: string;
  href: string;
  copy: (locale: ReminderLocale) => { title: string; body: string };
};

type PlanWithValues = ReminderPlan & { planner_values: unknown };
type Page<T> = PromiseLike<{ data: unknown; error: unknown }> & { __row?: T };

/** Reads every page of a query. `query` must have a stable order. */
export async function readAllPages<T>(query: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += READ_PAGE_SIZE) {
    const { data, error } = await query(from, from + READ_PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < READ_PAGE_SIZE) return rows;
  }
}

function fetchPlansByRaceDay<T extends ReminderPlan = ReminderPlan>(
  client: SupabaseClient,
  window: { from: string; to: string },
  extraColumns = "",
) {
  return readAllPages<T>((from, to) =>
    client
      .from("race_plans")
      .select(`${REMINDER_PLAN_COLUMNS}${extraColumns},races!inner(${REMINDER_RACE_COLUMNS})`)
      .gte("races.race_date", window.from)
      .lte("races.race_date", window.to)
      .order("id")
      .range(from, to)
  );
}

function uniqueRaceIds(plans: readonly ReminderPlan[]) {
  return [...new Set(plans.flatMap((plan) => (plan.race_id ? [plan.race_id] : [])))];
}

async function buildResultReminders(client: SupabaseClient, now: Date): Promise<RaceCalendarReminder[]> {
  const plans = await fetchPlansByRaceDay(
    client,
    raceDayWindow(parisDay(now), -RACE_RESULT_MAX_DAYS, -RACE_RESULT_MIN_DAYS),
  );
  const answered = new Set<string>();
  for (const raceIds of chunkArray(uniqueRaceIds(plans), FILTER_CHUNK_SIZE)) {
    const rows = await readAllPages<{ user_id: string; race_id: string }>((from, to) =>
      client.from("race_results").select("user_id,race_id").in("race_id", raceIds)
        .order("race_id").order("user_id").range(from, to)
    );
    rows.forEach((row) => answered.add(`${row.user_id}:${row.race_id}`));
  }

  return selectRaceResultPlans(plans, answered, now).map((plan) => ({
    userId: plan.user_id,
    kind: "race-result",
    eventId: plan.races?.race_events?.id ?? plan.race_id!,
    raceId: plan.race_id!,
    raceDay: plan.races!.race_date!,
    planId: plan.id,
    href: "/(app)/plans",
    copy: (locale) => buildRaceResultReminderCopy(locale, getReminderRaceName(plan)),
  }));
}

/** Runners who prepare a race here (a plan or a ticked item) and still miss mandatory gear of its Livret. */
async function buildGearReminders(client: SupabaseClient, now: Date): Promise<RaceCalendarReminder[]> {
  const today = parisDay(now);
  const window = raceDayWindow(today, GEAR_MIN_DAYS_BEFORE, GEAR_MAX_DAYS_BEFORE);
  const races = await readAllPages<{ id: string; race_date: string } & NonNullable<ReminderPlan["races"]>>((from, to) =>
    client.from("races").select(`id,${REMINDER_RACE_COLUMNS}`).eq("racebook_is_live", true)
      .gte("race_date", window.from).lte("race_date", window.to).order("id").range(from, to)
  );
  if (races.length === 0) return [];
  const plans = await fetchPlansByRaceDay(client, window);
  const reminders: RaceCalendarReminder[] = [];

  for (const race of races) {
    const { data: state, error } = await client
      .from("racebook_publication_states")
      .select("racebook_publications!racebook_publication_states_current_publication_fkey(content)")
      .eq("race_id", race.id)
      .maybeSingle();
    if (error) throw error;
    const publication = (state as { racebook_publications?: { content?: unknown } | null } | null)
      ?.racebook_publications;
    const requiredKeys = readRequiredGearKeys(publication?.content);
    if (requiredKeys.length === 0) continue;

    const checks = await readAllPages<{ user_id: string; item_key: string }>((from, to) =>
      client.from("racebook_gear_checks").select("user_id,item_key").eq("race_id", race.id)
        .order("user_id").order("item_key").range(from, to)
    );
    const checkedByUser = new Map<string, Set<string>>();
    plans.filter((plan) => plan.race_id === race.id).forEach((plan) => checkedByUser.set(plan.user_id, new Set()));
    for (const check of checks) {
      const checked = checkedByUser.get(check.user_id) ?? new Set<string>();
      checkedByUser.set(check.user_id, checked.add(check.item_key));
    }

    const raceName = getReminderRaceName({ races: race, name: race.name });
    for (const [userId, checked] of checkedByUser) {
      const missingCount = requiredKeys.filter((key) => !checked.has(key)).length;
      if (missingCount === 0) continue;
      reminders.push({
        userId,
        kind: "race-gear",
        eventId: race.race_events?.id ?? race.id,
        raceId: race.id,
        raceDay: race.race_date,
        href: `/(app)/race/${race.id}/racebook?tab=gear`,
        copy: (locale) => buildGearReminderCopy(locale, raceName, missingCount, today, race.race_date),
      });
    }
  }
  return reminders;
}

/** A plan the runner may edit: without access to its details, "add your fueling" would open a paywall. */
export async function isPlanUnlocked(client: SupabaseClient, plan: ReminderPlan): Promise<boolean> {
  const { data, error } = await client.rpc("runner_plan_is_unlocked", {
    target_plan_id: plan.id,
    target_user_id: plan.user_id,
  });
  if (error) throw error;
  return data === true;
}

async function buildFuelingReminders(client: SupabaseClient, now: Date): Promise<RaceCalendarReminder[]> {
  const today = parisDay(now);
  const plans = await fetchPlansByRaceDay<PlanWithValues>(
    client,
    raceDayWindow(today, FUELING_MIN_DAYS_BEFORE, FUELING_MAX_DAYS_BEFORE),
    ",planner_values",
  );
  const reminders: RaceCalendarReminder[] = [];
  for (const plan of plans) {
    if (!plan.race_id || !plan.races?.race_date || !isIncompletePlan(plan.planner_values)) continue;
    if (!isOlderThan(plan.updated_at, UNFINISHED_PLAN_MIN_AGE_MS, now)) continue;
    if (!(await isPlanUnlocked(client, plan))) continue;
    const raceDay = plan.races.race_date;
    reminders.push({
      userId: plan.user_id,
      kind: "race-fueling",
      eventId: plan.races.race_events?.id ?? plan.race_id,
      raceId: plan.race_id,
      raceDay,
      planId: plan.id,
      href: `/(app)/plan/${plan.id}/edit`,
      copy: (locale) => buildFuelingReminderCopy(locale, getReminderRaceName(plan), today, raceDay),
    });
  }
  return reminders;
}

type RacePlaceRow = {
  id: string;
  race_date: string;
  distance_km: number | string | null;
  elevation_gain_m: number | string | null;
  participation_mode: string | null;
  race_events: {
    id: string;
    name: string;
    location_latitude: number | string | null;
    location_longitude: number | string | null;
  } | null;
};

const RACE_PLACE_COLUMNS =
  "id,race_date,distance_km,elevation_gain_m,participation_mode,race_events!inner(id,name,location_latitude,location_longitude)";

function toCandidate(row: RacePlaceRow): (NextRaceCandidate & { eventName: string }) | null {
  const event = row.race_events;
  if (!event || event.location_latitude == null || event.location_longitude == null) return null;
  return {
    raceId: row.id,
    raceDate: row.race_date,
    eventId: event.id,
    eventName: event.name,
    distanceKm: Number(row.distance_km),
    elevationGainM: Number(row.elevation_gain_m),
    latitude: Number(event.location_latitude),
    longitude: Number(event.location_longitude),
  };
}

type PastRaceRow = RacePlaceRow & { event_id: string };

/** Runners who prepared a past race here: a plan, a ticked item, or the event kept as a favorite. */
async function fetchPastEventInterests(client: SupabaseClient, races: readonly PastRaceRow[]) {
  const raceById = new Map(races.map((race) => [race.id, race]));
  const interests: PastEventInterest[] = [];

  for (const raceIds of chunkArray([...raceById.keys()], FILTER_CHUNK_SIZE)) {
    const plans = await readAllPages<{ user_id: string; race_id: string }>((from, to) =>
      client.from("race_plans").select("id,user_id,race_id").in("race_id", raceIds).order("id").range(from, to)
    );
    const checks = await readAllPages<{ user_id: string; race_id: string }>((from, to) =>
      client.from("racebook_gear_checks").select("user_id,race_id").in("race_id", raceIds)
        .order("race_id").order("user_id").order("item_key").range(from, to)
    );
    for (const row of [...plans, ...checks]) {
      const race = raceById.get(row.race_id);
      if (!race) continue;
      interests.push({ userId: row.user_id, eventId: race.event_id, raceDate: race.race_date, raceId: race.id });
    }
  }

  const lastDayByEvent = new Map<string, string>();
  for (const race of races) {
    if (race.race_date > (lastDayByEvent.get(race.event_id) ?? "")) lastDayByEvent.set(race.event_id, race.race_date);
  }
  for (const eventIds of chunkArray([...lastDayByEvent.keys()], FILTER_CHUNK_SIZE)) {
    const favorites = await readAllPages<{ user_id: string; event_id: string }>((from, to) =>
      client.from("user_favorite_race_events").select("id,user_id,event_id").in("event_id", eventIds)
        .order("id").range(from, to)
    );
    for (const row of favorites) {
      interests.push({
        userId: row.user_id,
        eventId: row.event_id,
        raceDate: lastDayByEvent.get(row.event_id)!,
        raceId: null,
      });
    }
  }
  return interests;
}

async function fetchUsersWithUpcomingRace(client: SupabaseClient, userIds: readonly string[], today: string) {
  const users = new Set<string>();
  for (const chunk of chunkArray([...new Set(userIds)], FILTER_CHUNK_SIZE)) {
    const rows = await readAllPages<{ user_id: string }>((from, to) =>
      client.from("race_plans").select("id,user_id,races!inner(race_date)").in("user_id", chunk)
        .gte("races.race_date", today).order("id").range(from, to)
    );
    rows.forEach((row) => users.add(row.user_id));
  }
  return users;
}

async function findNextRace(client: SupabaseClient, reference: NextRaceReference, today: string) {
  const latitudeSpan = NEXT_RACE_MAX_DISTANCE_KM / 111;
  const longitudeSpan = latitudeSpan / Math.max(0.2, Math.cos((reference.latitude * Math.PI) / 180));
  const ahead = raceDayWindow(today, NEARBY_MIN_DAYS_AHEAD, NEARBY_MAX_DAYS_AHEAD);
  const rows = await readAllPages<RacePlaceRow>((from, to) =>
    client.from("races").select(RACE_PLACE_COLUMNS)
      .eq("is_live", true).eq("race_events.is_live", true).gt("elevation_gain_m", 0)
      .gte("race_date", ahead.from).lte("race_date", ahead.to)
      .gte("race_events.location_latitude", reference.latitude - latitudeSpan)
      .lte("race_events.location_latitude", reference.latitude + latitudeSpan)
      .gte("race_events.location_longitude", reference.longitude - longitudeSpan)
      .lte("race_events.location_longitude", reference.longitude + longitudeSpan)
      .order("id").range(from, to)
  );
  // A relay-only format is shared between runners: it is not a race for one runner.
  return pickNextRace(
    reference,
    rows.filter((row) => row.participation_mode !== "relay").flatMap((row) => toCandidate(row) ?? []),
  );
}

async function buildNextRaceReminders(client: SupabaseClient, now: Date): Promise<RaceCalendarReminder[]> {
  const today = parisDay(now);
  const past = raceDayWindow(today, -NEXT_RACE_MAX_DAYS_AFTER, -NEXT_RACE_MIN_DAYS_AFTER);
  const races = await readAllPages<PastRaceRow>((from, to) =>
    client.from("races").select(`event_id,${RACE_PLACE_COLUMNS}`)
      .gte("race_date", past.from).lte("race_date", past.to).order("id").range(from, to)
  );
  const allInterests = await fetchPastEventInterests(client, races);
  const busyUsers = await fetchUsersWithUpcomingRace(client, allInterests.map((interest) => interest.userId), today);
  const interests = selectPastEventInterests(allInterests, busyUsers);

  const formats = races.flatMap((race) => toCandidate(race) ?? []);
  const nextByFormat = new Map<string, Awaited<ReturnType<typeof findNextRace>>>();
  const reminders: RaceCalendarReminder[] = [];
  for (const { userId, eventId, raceDate, raceId } of interests) {
    const reference = formats.find((format) => format.raceId === raceId) ??
      pickMiddleFormat(formats.filter((format) => format.eventId === eventId));
    if (!reference) continue;
    if (!nextByFormat.has(reference.raceId)) {
      nextByFormat.set(reference.raceId, await findNextRace(client, reference, today));
    }
    const next = nextByFormat.get(reference.raceId);
    if (!next) continue;
    reminders.push({
      userId,
      kind: "next-race",
      eventId,
      raceId: reference.raceId,
      raceDay: raceDate,
      href: `/(app)/catalog?eventId=${next.eventId}&sheet=next-race`,
      copy: (locale) => buildNextRaceReminderCopy(locale, next, reference.eventName),
    });
  }
  return reminders;
}

/** One-time message after the release of « Ma saison », to the runners who already have a race in it. */
async function buildSeasonReadyReminders(client: SupabaseClient, now: Date): Promise<RaceCalendarReminder[]> {
  if (!isSeasonReadyDue(parisDay(now))) return [];
  const plans = await readAllPages<{ user_id: string; races: { event_id: string | null } | null }>((from, to) =>
    client.from("race_plans").select("id,user_id,races!inner(event_id)").order("id").range(from, to)
  );
  const favorites = await readAllPages<{ user_id: string; event_id: string }>((from, to) =>
    client.from("user_favorite_race_events").select("id,user_id,event_id").order("id").range(from, to)
  );
  const userIds = selectSeasonReadyUsers([
    ...plans.map((plan) => ({ userId: plan.user_id, eventId: plan.races?.event_id ?? null })),
    ...favorites.map((favorite) => ({ userId: favorite.user_id, eventId: favorite.event_id })),
  ]);
  return userIds.map((userId) => ({
    userId,
    kind: "season-ready",
    // Not tied to a race: the key is the same for everyone, so the message is sent once per runner.
    eventId: "season",
    raceId: "",
    raceDay: SEASON_READY_FIRST_DAY,
    href: "/(app)/plans",
    copy: buildSeasonReadyReminderCopy,
  }));
}

/** Most useful message first: one reminder is kept per runner and per run. */
const CALENDAR_STEPS = [
  { kind: "race-result", build: buildResultReminders },
  { kind: "race-gear", build: buildGearReminders },
  { kind: "race-fueling", build: buildFuelingReminders },
  { kind: "next-race", build: buildNextRaceReminders },
  { kind: "season-ready", build: buildSeasonReadyReminders },
] as const;

/** A message that cannot be prepared does not hold back the others: it is logged and named in the run summary. */
export async function buildRaceCalendarReminders(client: SupabaseClient, now: Date) {
  const reminders: RaceCalendarReminder[] = [];
  const failedKinds: RaceCalendarKind[] = [];
  for (const step of CALENDAR_STEPS) {
    try {
      reminders.push(...(await step.build(client, now)));
    } catch (error) {
      console.error(`Unable to prepare the ${step.kind} reminders.`, error);
      failedKinds.push(step.kind);
    }
  }
  return { reminders, failedKinds };
}
