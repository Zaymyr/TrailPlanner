/**
 * Who gets a scheduled reminder, and when. Pure rules without any Deno or network dependency, so they are
 * tested by `apps/web/lib/push-reminder-rules.test.ts` (see docs/05-integrations/supabase-edge-functions.md).
 */

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A plan without a dated race and without fueling is recalled once, one to seven days after its last change. */
export const UNFINISHED_PLAN_MIN_AGE_MS = DAY_MS;
export const UNFINISHED_PLAN_MAX_AGE_MS = 7 * DAY_MS;

/** "Tu as mis combien ?" is sent from the day after the race, and never for a race older than three days. */
export const RACE_RESULT_MIN_DAYS = 1;
export const RACE_RESULT_MAX_DAYS = 3;
/** From this distance the race may still be running the next morning: the question waits one more day. */
const LONG_RACE_KM = 100;

/** Hard stop of one run. The rest leaves on the next run if it is still due, and is dropped otherwise. */
export const MAX_REMINDERS_PER_RUN = 200;

/** PostgREST filters travel in the URL: a long list of ids makes the request fail. */
export const FILTER_CHUNK_SIZE = 50;

export type ReminderPlan = {
  id: string;
  user_id: string;
  name: string;
  updated_at: string;
  race_id: string | null;
  races: {
    name: string;
    race_date: string | null;
    distance_km: number | string | null;
    race_events: { id: string; name: string } | null;
  } | null;
};

export function chunkArray<T>(items: readonly T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

/** Calendar day in France, where the races of the catalog take place. */
export function parisDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS);
}

export function isRaceResultReminderDue(plan: ReminderPlan, now: Date): boolean {
  const raceDate = plan.races?.race_date;
  if (!plan.race_id || !raceDate) return false;
  const minDays = Number(plan.races?.distance_km ?? 0) >= LONG_RACE_KM ? RACE_RESULT_MIN_DAYS + 1 : RACE_RESULT_MIN_DAYS;
  const days = daysBetween(raceDate, parisDay(now));
  return days >= minDays && days <= RACE_RESULT_MAX_DAYS;
}

export function isOlderThan(isoDate: string, ageMs: number, now: Date): boolean {
  return now.getTime() - Date.parse(isoDate) >= ageMs;
}

export function isUnfinishedPlanReminderDue(plan: ReminderPlan, now: Date): boolean {
  // The calendar of a dated race has its own fueling reminder: never both.
  if (plan.races?.race_date) return false;
  return isOlderThan(plan.updated_at, UNFINISHED_PLAN_MIN_AGE_MS, now) &&
    !isOlderThan(plan.updated_at, UNFINISHED_PLAN_MAX_AGE_MS, now);
}

type SuppliesLike = { supplies?: unknown } | null;

/** No product at the start nor at any aid station. */
export function isIncompletePlan(plannerValues: unknown): boolean {
  const values = (plannerValues ?? {}) as { startSupplies?: unknown; aidStations?: unknown };
  const stations = Array.isArray(values.aidStations) ? (values.aidStations as SuppliesLike[]) : [];
  return [values.startSupplies, ...stations.map((station) => station?.supplies)]
    .every((supplies) => !Array.isArray(supplies) || supplies.length === 0);
}

/** One race per runner: the most recent one that is due and has no result yet. */
export function selectRaceResultPlans<T extends ReminderPlan>(
  plans: readonly T[],
  answered: ReadonlySet<string>,
  now: Date,
): T[] {
  const byUser = new Map<string, T>();
  for (const plan of plans) {
    if (!isRaceResultReminderDue(plan, now) || answered.has(`${plan.user_id}:${plan.race_id}`)) continue;
    const current = byUser.get(plan.user_id);
    if (!current || (plan.races?.race_date ?? "") > (current.races?.race_date ?? "")) byUser.set(plan.user_id, plan);
  }
  return [...byUser.values()];
}

/** Quiet time after any reminder, a little under two days so that a daily run is not shifted by a few minutes. */
export const QUIET_PERIOD_MS = 47 * HOUR_MS;

export type SentReminder = { user_id: string; dedupe_key: string; created_at: string };

/**
 * What really leaves: never the same message twice to a runner, one message per runner and per run, nothing
 * during the quiet period, within the run limit. The first kind in the list wins.
 */
export function limitReminders<T extends { userId: string; dedupeKey: string }>(
  reminders: readonly T[],
  sent: readonly SentReminder[],
  now: Date,
  limit = MAX_REMINDERS_PER_RUN,
): T[] {
  const alreadySent = new Set(sent.map((row) => `${row.user_id}:${row.dedupe_key}`));
  const unavailableUsers = new Set(
    sent.filter((row) => !isOlderThan(row.created_at, QUIET_PERIOD_MS, now)).map((row) => row.user_id),
  );
  const kept: T[] = [];
  for (const reminder of reminders) {
    if (kept.length >= limit) break;
    if (unavailableUsers.has(reminder.userId) || alreadySent.has(`${reminder.userId}:${reminder.dedupeKey}`)) continue;
    unavailableUsers.add(reminder.userId);
    kept.push(reminder);
  }
  return kept;
}

/** The phone the runner used last: an old phone or a former installation stays silent. */
export function keepLatestDevices<T extends { user_id: string; last_seen_at: string }>(devices: readonly T[]) {
  const byUser = new Map<string, T>();
  for (const device of devices) {
    const current = byUser.get(device.user_id);
    if (!current || Date.parse(device.last_seen_at) > Date.parse(current.last_seen_at)) byUser.set(device.user_id, device);
  }
  return byUser;
}

/** Many formats are only named by their distance ("60 km"): the event name is then the one the runner knows. */
export function getReminderRaceName(plan: Pick<ReminderPlan, "name" | "races">): string {
  const formatName = plan.races?.name.trim() ?? "";
  if (formatName && !/^\d/.test(formatName)) return formatName;
  return plan.races?.race_events?.name || formatName || plan.name;
}

export function buildRaceResultReminderCopy(locale: "fr" | "en", raceName: string) {
  return locale === "fr"
    ? {
        title: `Alors, ${raceName}, tu as mis combien ?`,
        body: "Donne ton temps : ton allure se corrige et tu vois trois courses proches à préparer.",
      }
    : {
        title: `So, ${raceName}, what was your time?`,
        body: "Enter your time to correct your pace and see three nearby races to prepare.",
      };
}
