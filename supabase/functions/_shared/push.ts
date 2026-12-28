import { createClient } from "npm:@supabase/supabase-js@2";

import {
  addDays,
  buildRaceResultReminderCopy,
  chunkArray,
  FILTER_CHUNK_SIZE,
  getReminderRaceName,
  isUnfinishedPlanReminderDue,
  limitReminders,
  parisDay,
  RACE_RESULT_MAX_DAYS,
  RACE_RESULT_MIN_DAYS,
  selectRaceResultPlans,
  UNFINISHED_PLAN_MAX_AGE_MS,
  UNFINISHED_PLAN_MIN_AGE_MS,
  type ReminderPlan,
} from "./push-reminder-rules.ts";

const EXPO_PUSH_API_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_PUSH_CHUNK_SIZE = 100;
/** Supabase's Data API caps every read at 1000 rows by default. */
const READ_PAGE_SIZE = 500;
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
type PushNotificationKind = "race-result" | "unfinished-plan";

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

type PushPlanRow = ReminderPlan & {
  planner_values: PlannerValuesLike | null;
};

type PlannerSupply = {
  productId?: string;
  quantity?: number;
};

type PlannerAidStation = {
  supplies?: PlannerSupply[] | null;
};

type PlannerValuesLike = {
  startSupplies?: PlannerSupply[] | null;
  aidStations?: PlannerAidStation[] | null;
};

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

function getPlannerSupplyCount(plannerValues?: PlannerValuesLike | null) {
  const startSupplies = Array.isArray(plannerValues?.startSupplies) ? plannerValues.startSupplies : [];
  const aidStations = Array.isArray(plannerValues?.aidStations) ? plannerValues.aidStations : [];

  return startSupplies.length + aidStations.reduce((sum, station) => {
    const supplies = Array.isArray(station?.supplies) ? station.supplies : [];
    return sum + supplies.length;
  }, 0);
}

function isIncompletePlan(plannerValues?: PlannerValuesLike | null) {
  return getPlannerSupplyCount(plannerValues) === 0;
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

async function fetchExistingDedupes(reminders: PendingReminder[]) {
  const existing = new Set<string>();

  for (const chunk of chunkArray(reminders, FILTER_CHUNK_SIZE)) {
    const { data, error } = await serviceClient
      .from("push_notification_events")
      .select("push_device_id,dedupe_key")
      .in("push_device_id", [...new Set(chunk.map((reminder) => reminder.pushDeviceId))])
      .in("dedupe_key", [...new Set(chunk.map((reminder) => reminder.dedupeKey))]);

    if (error) {
      throw error;
    }

    for (const row of (data ?? []) as Array<{ push_device_id: string; dedupe_key: string }>) {
      existing.add(`${row.push_device_id}:${row.dedupe_key}`);
    }
  }

  return existing;
}

async function storeNotificationEvents(reminders: PendingReminder[], results: ExpoPushResult[]) {
  if (reminders.length === 0) {
    return 0;
  }

  const rows = reminders.flatMap((reminder, index) => {
    const result = results[index];
    if (result?.status !== "ok") {
      return [];
    }

    return [
      {
        user_id: reminder.userId,
        push_device_id: reminder.pushDeviceId,
        plan_id: reminder.planId ?? null,
        notification_kind: reminder.kind,
        dedupe_key: reminder.dedupeKey,
        payload: reminder.payload,
        expo_ticket_id: result.id ?? null,
      },
    ];
  });

  if (rows.length === 0) {
    return 0;
  }

  const { error } = await serviceClient.from("push_notification_events").upsert(rows, {
    onConflict: "push_device_id,dedupe_key",
    ignoreDuplicates: true,
  });

  if (error) {
    throw error;
  }

  return rows.length;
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

const REMINDER_PLAN_COLUMNS = "id,user_id,name,updated_at,race_id,planner_values";

/** Plans whose race took place in the last few days. */
async function fetchRecentlyRacedPlans(now: Date) {
  const today = parisDay(now);
  const plans: PushPlanRow[] = [];

  for (let from = 0; ; from += READ_PAGE_SIZE) {
    const { data, error } = await serviceClient
      .from("race_plans")
      .select(`${REMINDER_PLAN_COLUMNS},races!inner(name,race_date,distance_km,race_events(name))`)
      .gte("races.race_date", addDays(today, -RACE_RESULT_MAX_DAYS))
      .lte("races.race_date", addDays(today, -RACE_RESULT_MIN_DAYS))
      .order("id")
      .range(from, from + READ_PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    const page = (data ?? []) as unknown as PushPlanRow[];
    plans.push(...page);
    if (page.length < READ_PAGE_SIZE) {
      return plans;
    }
  }
}

async function fetchAnsweredRaces(plans: PushPlanRow[]) {
  const answered = new Set<string>();
  const raceIds = [...new Set(plans.flatMap((plan) => (plan.race_id ? [plan.race_id] : [])))];

  for (const chunk of chunkArray(raceIds, FILTER_CHUNK_SIZE)) {
    for (let from = 0; ; from += READ_PAGE_SIZE) {
      const { data, error } = await serviceClient
        .from("race_results")
        .select("user_id,race_id")
        .in("race_id", chunk)
        .order("race_id")
        .order("user_id")
        .range(from, from + READ_PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      const page = (data ?? []) as Array<{ user_id: string; race_id: string }>;
      page.forEach((row) => answered.add(`${row.user_id}:${row.race_id}`));
      if (page.length < READ_PAGE_SIZE) {
        break;
      }
    }
  }

  return answered;
}

async function fetchLatestIncompletePlans(now: Date) {
  const latestByUserId = new Map<string, PushPlanRow>();

  for (let from = 0; ; from += READ_PAGE_SIZE) {
    const { data, error } = await serviceClient
      .from("race_plans")
      .select(`${REMINDER_PLAN_COLUMNS},races(name,race_date,distance_km,race_events(name))`)
      .gte("updated_at", new Date(now.getTime() - UNFINISHED_PLAN_MAX_AGE_MS).toISOString())
      .lte("updated_at", new Date(now.getTime() - UNFINISHED_PLAN_MIN_AGE_MS).toISOString())
      .order("updated_at", { ascending: false })
      .order("id")
      .range(from, from + READ_PAGE_SIZE - 1);

    if (error) {
      throw error;
    }

    const page = (data ?? []) as unknown as PushPlanRow[];
    for (const plan of page) {
      if (latestByUserId.has(plan.user_id)) continue;
      if (!isIncompletePlan(plan.planner_values) || !isUnfinishedPlanReminderDue(plan, now)) continue;
      latestByUserId.set(plan.user_id, plan);
    }
    if (page.length < READ_PAGE_SIZE) {
      return [...latestByUserId.values()];
    }
  }
}

async function fetchEnabledDevicesByUser(userIds: string[]) {
  const devicesByUserId = new Map<string, PushDeviceRow[]>();

  for (const chunk of chunkArray([...new Set(userIds)], FILTER_CHUNK_SIZE)) {
    const { data, error } = await serviceClient
      .from("push_devices")
      .select(DEVICE_COLUMNS)
      .eq("notifications_enabled", true)
      .in("user_id", chunk);

    if (error) {
      throw error;
    }

    for (const device of (data ?? []) as PushDeviceRow[]) {
      devicesByUserId.set(device.user_id, [...(devicesByUserId.get(device.user_id) ?? []), device]);
    }
  }

  return devicesByUserId;
}

/** Most useful reminder first: `limitReminders` keeps one per device. */
async function buildPendingReminders(now: Date) {
  const racedPlans = await fetchRecentlyRacedPlans(now);
  const resultPlans = selectRaceResultPlans(racedPlans, await fetchAnsweredRaces(racedPlans), now);
  const incompletePlans = await fetchLatestIncompletePlans(now);
  const devicesByUserId = await fetchEnabledDevicesByUser(
    [...resultPlans, ...incompletePlans].map((plan) => plan.user_id),
  );

  const pendingReminders: PendingReminder[] = [];

  resultPlans.forEach((plan) => {
    (devicesByUserId.get(plan.user_id) ?? []).forEach((device) => {
      const copy = buildRaceResultReminderCopy(normalizeLocale(device.locale), getReminderRaceName(plan));
      pendingReminders.push({
        userId: device.user_id,
        pushDeviceId: device.id,
        expoPushToken: device.expo_push_token,
        dedupeKey: `race-result:${plan.race_id}`,
        kind: "race-result",
        planId: plan.id,
        href: "/(app)/plans",
        title: copy.title,
        body: copy.body,
        payload: {
          href: "/(app)/plans",
          kind: "race-result",
          planId: plan.id,
          raceId: plan.race_id,
        },
      });
    });
  });

  incompletePlans.forEach((plan) => {
    (devicesByUserId.get(plan.user_id) ?? []).forEach((device) => {
      const copy = buildUnfinishedPlanReminderCopy(normalizeLocale(device.locale), plan.name);
      pendingReminders.push({
        userId: device.user_id,
        pushDeviceId: device.id,
        expoPushToken: device.expo_push_token,
        dedupeKey: `unfinished-plan:${plan.id}:${plan.updated_at}`,
        kind: "unfinished-plan",
        planId: plan.id,
        href: `/(app)/plan/${plan.id}/edit`,
        title: copy.title,
        body: copy.body,
        payload: {
          href: `/(app)/plan/${plan.id}/edit`,
          kind: "unfinished-plan",
          planId: plan.id,
          planUpdatedAt: plan.updated_at,
        },
      });
    });
  });

  return pendingReminders;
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
  const candidates = await buildPendingReminders(new Date());
  const existingDedupes = await fetchExistingDedupes(candidates);
  const newCandidates = candidates.filter(
    (candidate) => !existingDedupes.has(`${candidate.pushDeviceId}:${candidate.dedupeKey}`),
  );
  const remindersToSend = limitReminders(newCandidates);

  if (remindersToSend.length === 0) {
    return {
      disabledDeviceCount: 0,
      sentCount: 0,
      skippedDuplicateCount: candidates.length,
      totalCandidateCount: candidates.length,
    };
  }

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
    storeNotificationEvents(remindersToSend, results),
    disableDevicesByToken([...new Set(invalidTokens)]),
  ]);

  return {
    disabledDeviceCount,
    sentCount,
    skippedDuplicateCount: candidates.length - remindersToSend.length,
    totalCandidateCount: candidates.length,
  };
}
