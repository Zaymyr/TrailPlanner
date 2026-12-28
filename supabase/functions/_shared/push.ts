import { createClient } from "npm:@supabase/supabase-js@2";

import {
  buildRaceCalendarReminders,
  isPlanUnlocked,
  type RaceCalendarKind,
  type RaceCalendarReminder,
  readAllPages,
  REMINDER_PLAN_COLUMNS,
  REMINDER_RACE_COLUMNS,
} from "./push-race-calendar.ts";
import {
  chunkArray,
  FILTER_CHUNK_SIZE,
  isIncompletePlan,
  isUnfinishedPlanReminderDue,
  keepLatestDevices,
  limitReminders,
  UNFINISHED_PLAN_MAX_AGE_MS,
  UNFINISHED_PLAN_MIN_AGE_MS,
  type ReminderPlan,
  type SentReminder,
} from "./push-reminder-rules.ts";

const EXPO_PUSH_API_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_PUSH_CHUNK_SIZE = 100;
const DEVICE_COLUMNS =
  "id,user_id,expo_push_token,platform,locale,app_version,notifications_enabled,last_seen_at";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json",
};

type PushPlatform = "ios" | "android";
type PushLocale = "fr" | "en";
type PushNotificationKind = RaceCalendarKind | "unfinished-plan";

type PushDeviceRow = {
  id: string;
  user_id: string;
  expo_push_token: string;
  platform: PushPlatform;
  locale: PushLocale;
  app_version: string | null;
  notifications_enabled: boolean;
  last_seen_at: string;
};

type PushPlanRow = ReminderPlan & { planner_values: unknown };

export type PushRegisterInput = {
  userId: string;
  expoPushToken: string;
  platform: PushPlatform;
  locale: string;
  appVersion?: string | null;
  notificationsEnabled: boolean;
};

type PendingReminder = {
  userId: string;
  pushDeviceId: string;
  expoPushToken: string;
  dedupeKey: string;
  kind: PushNotificationKind;
  planId?: string;
  href: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
};

type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  sound: "default";
  data: Record<string, unknown>;
};

type ExpoPushResult = {
  status?: "ok" | "error";
  id?: string;
  message?: string;
  details?: {
    error?: string;
  };
};

export type ReminderRunSummary = {
  /** Calendar messages that could not be prepared during this run. */
  failedKinds: RaceCalendarKind[];
  disabledDeviceCount: number;
  sentCount: number;
  skippedDuplicateCount: number;
  totalCandidateCount: number;
};

const SUPABASE_URL = getRequiredEnv("SUPABASE_URL");
const SUPABASE_ANON_KEY = getRequiredEnv("SUPABASE_ANON_KEY");
const SUPABASE_SERVICE_ROLE_KEY = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");

const anonClient = createSupabaseClient(SUPABASE_ANON_KEY);
const serviceClient = createSupabaseClient(SUPABASE_SERVICE_ROLE_KEY);

function getRequiredEnv(name: string) {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}.`);
  }
  return value;
}

function createSupabaseClient(key: string) {
  return createClient(SUPABASE_URL, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function extractBearerToken(authorizationHeader: string | null) {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(" ");
  if (!scheme || !token || scheme.toLowerCase() !== "bearer") {
    return null;
  }

  return token.trim();
}

export function handleOptions(request: Request) {
  if (request.method !== "OPTIONS") {
    return null;
  }

  return new Response("ok", { headers: new Headers(corsHeaders) });
}

export function jsonResponse(payload: unknown, init?: ResponseInit) {
  const headers = new Headers(corsHeaders);

  if (init?.headers) {
    const responseHeaders = new Headers(init.headers);
    responseHeaders.forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return new Response(JSON.stringify(payload), {
    ...init,
    headers,
  });
}

export async function authenticateRequestUser(request: Request) {
  const accessToken = extractBearerToken(request.headers.get("authorization"));
  if (!accessToken) {
    return null;
  }

  const { data, error } = await anonClient.auth.getUser(accessToken);
  if (error || !data.user?.id) {
    console.error("Unable to authenticate push registration request.", error);
    return null;
  }

  return {
    userId: data.user.id,
  };
}

async function isValidCronSecret(candidateSecret: string) {
  const { data, error } = await serviceClient.rpc("is_valid_push_cron_secret", {
    candidate_secret: candidateSecret,
  });

  if (error) {
    console.error("Unable to validate push cron secret.", error);
    return false;
  }

  return data === true;
}

export async function verifyCronRequest(request: Request) {
  const requestSecret = request.headers.get("x-cron-secret")?.trim();
  if (!requestSecret) {
    return false;
  }

  return isValidCronSecret(requestSecret);
}

function normalizeLocale(locale: string): PushLocale {
  return locale.startsWith("fr") ? "fr" : "en";
}

function buildUnfinishedPlanReminderCopy(locale: PushLocale, planName: string) {
  if (locale === "fr") {
    return {
      title: "Ton plan n’est pas terminé",
      body: `Reviens finaliser ${planName} et ajouter tes ravitos.`,
    };
  }

  return {
    title: "Your plan is not finished yet",
    body: `Come back to finish ${planName} and add your fueling.`,
  };
}

/** Every reminder already sent to these runners, on any of their devices. */
async function fetchSentReminders(reminders: PendingReminder[]) {
  const sent: SentReminder[] = [];
  for (const userIds of chunkArray([...new Set(reminders.map((reminder) => reminder.userId))], FILTER_CHUNK_SIZE)) {
    sent.push(
      ...(await readAllPages<SentReminder>((from, to) =>
        serviceClient
          .from("push_notification_events")
          .select("id,user_id,dedupe_key,created_at")
          .in("user_id", userIds)
          .order("id")
          .range(from, to)
      )),
    );
  }
  return sent;
}

function buildNotificationEvent(reminder: PendingReminder, ticketId: string | null) {
  return {
    user_id: reminder.userId,
    push_device_id: reminder.pushDeviceId,
    plan_id: reminder.planId ?? null,
    notification_kind: reminder.kind,
    dedupe_key: reminder.dedupeKey,
    payload: reminder.payload,
    expo_ticket_id: ticketId,
  };
}

/**
 * Written before sending: when this fails nothing leaves, so a message can never repeat every day because its
 * trace could not be saved.
 */
async function claimReminders(reminders: PendingReminder[]) {
  const { error } = await serviceClient
    .from("push_notification_events")
    .insert(reminders.map((reminder) => buildNotificationEvent(reminder, null)));
  if (error) {
    throw error;
  }
}

/** Keeps the Expo ticket of what left, and frees what Expo refused so that it can be tried again. */
async function settleReminders(reminders: PendingReminder[], results: ExpoPushResult[]) {
  const sent = reminders.flatMap((reminder, index) => {
    const result = results[index];
    return result?.status === "ok" ? [buildNotificationEvent(reminder, result.id ?? null)] : [];
  });
  const refused = reminders.filter((_, index) => results[index]?.status !== "ok");

  if (sent.length > 0) {
    const { error } = await serviceClient
      .from("push_notification_events")
      .upsert(sent, { onConflict: "push_device_id,dedupe_key" });
    if (error) console.error("Unable to save the Expo tickets of the reminders.", error);
  }
  for (const reminder of refused) {
    const { error } = await serviceClient
      .from("push_notification_events")
      .delete()
      .eq("push_device_id", reminder.pushDeviceId)
      .eq("dedupe_key", reminder.dedupeKey);
    if (error) console.error("Unable to free a refused reminder.", error);
  }

  return sent.length;
}

async function disableDevicesByToken(tokens: string[]) {
  if (tokens.length === 0) {
    return 0;
  }

  for (const chunk of chunkArray(tokens, FILTER_CHUNK_SIZE)) {
    const { error } = await serviceClient
      .from("push_devices")
      .update({ notifications_enabled: false })
      .in("expo_push_token", chunk);

    if (error) {
      throw error;
    }
  }

  return tokens.length;
}

async function sendExpoPushMessages(messages: ExpoPushMessage[]) {
  const accessToken = Deno.env.get("EXPO_ACCESS_TOKEN")?.trim() || null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const results: ExpoPushResult[] = [];

  for (const chunk of chunkArray(messages, EXPO_PUSH_CHUNK_SIZE)) {
    const response = await fetch(EXPO_PUSH_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(chunk),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unable to read Expo push error.");
      console.error("Expo push send failed", errorText);
      results.push(
        ...chunk.map(() => ({
          status: "error" as const,
          message: errorText,
        })),
      );
      continue;
    }

    const payload = (await response.json().catch(() => null)) as { data?: ExpoPushResult[] } | null;
    const chunkResults = Array.isArray(payload?.data) ? payload.data : [];

    if (chunkResults.length !== chunk.length) {
      results.push(
        ...chunk.map(() => ({
          status: "error" as const,
          message: "Unexpected Expo push response shape.",
        })),
      );
      continue;
    }

    results.push(...chunkResults);
  }

  return results;
}

/** Latest plan without fueling of each runner, when its race has no date. */
async function fetchLatestIncompletePlans(now: Date) {
  const plans = await readAllPages<PushPlanRow>((from, to) =>
    serviceClient
      .from("race_plans")
      .select(`${REMINDER_PLAN_COLUMNS},planner_values,races(${REMINDER_RACE_COLUMNS})`)
      .gte("updated_at", new Date(now.getTime() - UNFINISHED_PLAN_MAX_AGE_MS).toISOString())
      .lte("updated_at", new Date(now.getTime() - UNFINISHED_PLAN_MIN_AGE_MS).toISOString())
      .order("updated_at", { ascending: false })
      .order("id")
      .range(from, to)
  );

  const latestByUserId = new Map<string, PushPlanRow>();
  for (const plan of plans) {
    if (latestByUserId.has(plan.user_id)) continue;
    if (!isIncompletePlan(plan.planner_values) || !isUnfinishedPlanReminderDue(plan, now)) continue;
    if (!(await isPlanUnlocked(serviceClient, plan))) continue;
    latestByUserId.set(plan.user_id, plan);
  }
  return [...latestByUserId.values()];
}

async function fetchLatestDeviceByUser(userIds: string[]) {
  const devices: PushDeviceRow[] = [];
  for (const chunk of chunkArray([...new Set(userIds)], FILTER_CHUNK_SIZE)) {
    devices.push(
      ...(await readAllPages<PushDeviceRow>((from, to) =>
        serviceClient
          .from("push_devices")
          .select(DEVICE_COLUMNS)
          .eq("notifications_enabled", true)
          .in("user_id", chunk)
          .order("id")
          .range(from, to)
      )),
    );
  }
  return keepLatestDevices(devices);
}

function buildCalendarReminder(reminder: RaceCalendarReminder, device: PushDeviceRow): PendingReminder {
  const { kind, eventId, raceId, raceDay, planId, href } = reminder;
  return {
    userId: device.user_id,
    pushDeviceId: device.id,
    expoPushToken: device.expo_push_token,
    // Once per event and year: this is what keeps the calendar to four messages.
    dedupeKey: `${kind}:${eventId}:${raceDay.slice(0, 4)}`,
    kind,
    planId,
    href,
    ...reminder.copy(normalizeLocale(device.locale)),
    payload: { href, kind, planId, raceId },
  };
}

/** Most useful reminder first: `limitReminders` keeps one per runner. */
async function buildPendingReminders(now: Date) {
  const { reminders: calendarReminders, failedKinds } = await buildRaceCalendarReminders(serviceClient, now);
  const incompletePlans = await fetchLatestIncompletePlans(now);
  const deviceByUserId = await fetchLatestDeviceByUser([
    ...calendarReminders.map((reminder) => reminder.userId),
    ...incompletePlans.map((plan) => plan.user_id),
  ]);

  const pendingReminders = calendarReminders.flatMap((reminder) => {
    const device = deviceByUserId.get(reminder.userId);
    return device ? [buildCalendarReminder(reminder, device)] : [];
  });

  incompletePlans.forEach((plan) => {
    const device = deviceByUserId.get(plan.user_id);
    if (!device) return;
    const href = `/(app)/plan/${plan.id}/edit`;
    pendingReminders.push({
      userId: device.user_id,
      pushDeviceId: device.id,
      expoPushToken: device.expo_push_token,
      dedupeKey: `unfinished-plan:${plan.id}`,
      kind: "unfinished-plan",
      planId: plan.id,
      href,
      ...buildUnfinishedPlanReminderCopy(normalizeLocale(device.locale), plan.name),
      payload: { href, kind: "unfinished-plan", planId: plan.id },
    });
  });

  return { pendingReminders, failedKinds };
}

export async function upsertPushDevice(input: PushRegisterInput) {
  const { data, error } = await serviceClient
    .from("push_devices")
    .upsert(
      {
        user_id: input.userId,
        expo_push_token: input.expoPushToken,
        platform: input.platform,
        locale: normalizeLocale(input.locale),
        app_version: input.appVersion ?? null,
        notifications_enabled: input.notificationsEnabled,
        last_seen_at: new Date().toISOString(),
      },
      {
        onConflict: "expo_push_token",
      },
    )
    .select("id,user_id,expo_push_token,platform,locale,app_version,notifications_enabled,last_seen_at")
    .single();

  if (error) {
    throw error;
  }

  return data as PushDeviceRow;
}

export async function sendScheduledPushReminders(): Promise<ReminderRunSummary> {
  const now = new Date();
  const { pendingReminders: candidates, failedKinds } = await buildPendingReminders(now);
  const remindersToSend = limitReminders(candidates, await fetchSentReminders(candidates), now);

  if (remindersToSend.length === 0) {
    return {
      disabledDeviceCount: 0,
      failedKinds,
      sentCount: 0,
      skippedDuplicateCount: candidates.length,
      totalCandidateCount: candidates.length,
    };
  }

  await claimReminders(remindersToSend);
  const results = await sendExpoPushMessages(
    remindersToSend.map<ExpoPushMessage>((reminder) => ({
      to: reminder.expoPushToken,
      title: reminder.title,
      body: reminder.body,
      sound: "default",
      data: reminder.payload,
    })),
  );

  const invalidTokens = remindersToSend.flatMap((reminder, index) => {
    const result = results[index];
    if (result?.status === "error" && result.details?.error === "DeviceNotRegistered") {
      return [reminder.expoPushToken];
    }
    return [];
  });

  const [sentCount, disabledDeviceCount] = await Promise.all([
    settleReminders(remindersToSend, results),
    disableDevicesByToken([...new Set(invalidTokens)]),
  ]);

  return {
    disabledDeviceCount,
    failedKinds,
    sentCount,
    skippedDuplicateCount: candidates.length - remindersToSend.length,
    totalCandidateCount: candidates.length,
  };
}
