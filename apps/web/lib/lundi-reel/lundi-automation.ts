import { z } from "zod";

import { formatPublishTime, type ReelAutomationSettings } from "../reel-automation";
import { addDays, parisToday } from "../reel-planner";
import type { SupabaseServiceConfig } from "../supabase";
import { planLundiReels, type LundiFormat, type LundiLockedSlot, type LundiPinnedSlot, type LundiSlot } from "./lundi-planner";

/**
 * Automatic « course du lundi »: one slot per Monday (`lundi_reel_items`), refreshed and advanced
 * by /api/cron/lundi-reel-automation with the reel automation's switches plus the series' own two
 * (`lundi_reel_enabled`, `lundi_reel_auto_publish`). Same shape as the automatic carousels
 * (lib/carousels/carousel-automation.ts). Rules: docs/05-integrations/lundi-reel.md (« Planning »).
 */

export const LUNDI_ITEM_STATUSES = ["planned", "generating", "rendering", "drafted", "scheduled", "skipped", "failed"] as const;
export const LUNDI_ITEM_STEPS = ["content", "render"] as const;
export const LUNDI_ITEM_REASONS = ["too_late", "no_candidate", "occupied", "duplicate", "excluded", "ineligible"] as const;
export const LUNDI_MAX_ATTEMPTS = 3;
/** Longer than the function limit (300 s), so two ticks never run the same slot. */
export const LUNDI_LEASE_MS = 10 * 60 * 1_000;

const RECOMPUTED_REASONS = new Set(["too_late", "no_candidate", "occupied"]);

export const lundiItemSchema = z.object({
  id: z.string().uuid(),
  planned_publish_date: z.string(),
  race_id: z.string().uuid().nullable(),
  edition_key: z.string().nullable(),
  pinned: z.boolean(),
  status: z.enum(LUNDI_ITEM_STATUSES),
  step: z.enum(LUNDI_ITEM_STEPS).nullable(),
  attempts: z.number().int(),
  error: z.string().nullable(),
  reason: z.enum(LUNDI_ITEM_REASONS).nullable(),
  work: z.record(z.string(), z.unknown()).nullable(),
  render_job_id: z.string().uuid().nullable(),
  social_post_id: z.string().uuid().nullable(),
  locked_until: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  races: z.object({ name: z.string(), race_events: z.object({ name: z.string().nullable() }).nullable().optional() }).nullable().optional(),
});
export type LundiItem = z.infer<typeof lundiItemSchema>;

const ITEM_COLUMNS = "id,planned_publish_date,race_id,edition_key,pinned,status,step,attempts,error,reason,work,render_job_id,social_post_id,locked_until,created_at,updated_at,races(name,race_events(name))";
export const LUNDI_RECOMPUTABLE_FILTER = "or=(status.eq.planned,and(status.eq.skipped,reason.in.(too_late,no_candidate,occupied)))";

/** Planned slots and automatic skips are recomputed; everything else is kept. */
export const isRecomputableLundi = (item: Pick<LundiItem, "status" | "reason">) =>
  item.status === "planned" || (item.status === "skipped" && item.reason !== null && RECOMPUTED_REASONS.has(item.reason));

const itemRaceName = (item: LundiItem) => {
  const name = item.races?.name ?? null;
  const event = item.races?.race_events?.name ?? null;
  return name && event && event !== name && !name.includes(event) ? `${event} · ${name}` : name;
};

export const toPublicLundiItems = (items: LundiItem[], settings: Pick<ReelAutomationSettings, "lead_days">) => items.map((item) => ({
  id: item.id,
  plannedPublishDate: item.planned_publish_date,
  generateOn: addDays(item.planned_publish_date, -settings.lead_days),
  raceId: item.race_id,
  raceName: itemRaceName(item),
  pinned: item.pinned,
  status: item.status,
  step: item.step,
  attempts: item.attempts,
  error: item.error,
  reason: item.reason,
  renderJobId: item.render_job_id,
  socialPostId: item.social_post_id,
}));
export type PublicLundiItem = ReturnType<typeof toPublicLundiItems>[number];

// -- Repository ---------------------------------------------------------------------------------

export type LundiItemRepository = {
  list: () => Promise<LundiItem[]>;
  get: (id: string) => Promise<LundiItem | null>;
  insert: (rows: Record<string, unknown>[]) => Promise<void>;
  update: (id: string, patch: Record<string, unknown>, filter?: string) => Promise<LundiItem | null>;
  remove: (ids: string[], filter: string) => Promise<void>;
  claim: (id: string, now: Date, until: Date) => Promise<LundiItem | null>;
};

const headers = (supabase: SupabaseServiceConfig, extra: Record<string, string> = {}) => ({
  apikey: supabase.supabaseServiceRoleKey,
  Authorization: `Bearer ${supabase.supabaseServiceRoleKey}`,
  "Content-Type": "application/json",
  ...extra,
});

const parseItems = async (response: Response, action: string) => {
  if (!response.ok) throw new Error(`Unable to ${action} lundi reel items (${response.status}).`);
  return z.array(lundiItemSchema).parse(await response.json());
};

export const createLundiItemRepository = (supabase: SupabaseServiceConfig, fetcher: typeof fetch = fetch): LundiItemRepository => {
  const base = `${supabase.supabaseUrl}/rest/v1/lundi_reel_items`;
  const patch = async (query: string, body: Record<string, unknown>) => parseItems(await fetcher(`${base}?${query}&select=${ITEM_COLUMNS}`, {
    method: "PATCH", headers: headers(supabase, { Prefer: "return=representation" }), body: JSON.stringify(body), cache: "no-store",
  }), "update");
  return {
    list: async () => {
      const response = await fetcher(`${base}?select=${ITEM_COLUMNS}&order=planned_publish_date.asc&limit=1000`, { headers: headers(supabase), cache: "no-store" });
      // A deployment ahead of its migration (a Preview on the live database) has no table yet: no slot.
      if (response.status === 404) return [];
      return parseItems(response, "list");
    },
    get: async (id) => (await parseItems(await fetcher(`${base}?id=eq.${id}&select=${ITEM_COLUMNS}&limit=1`, { headers: headers(supabase), cache: "no-store" }), "read"))[0] ?? null,
    insert: async (rows) => {
      if (!rows.length) return;
      const response = await fetcher(`${base}?on_conflict=planned_publish_date`, {
        method: "POST", headers: headers(supabase, { Prefer: "resolution=ignore-duplicates,return=minimal" }), body: JSON.stringify(rows), cache: "no-store",
      });
      if (!response.ok) throw new Error(`Unable to insert lundi reel items (${response.status}).`);
    },
    update: async (id, body, filter) => (await patch(`id=eq.${id}${filter ? `&${filter}` : ""}`, body))[0] ?? null,
    remove: async (ids, filter) => {
      if (!ids.length) return;
      const response = await fetcher(`${base}?id=in.(${ids.join(",")})&${filter}`, { method: "DELETE", headers: headers(supabase, { Prefer: "return=minimal" }), cache: "no-store" });
      if (!response.ok) throw new Error(`Unable to delete lundi reel items (${response.status}).`);
    },
    claim: async (id, now, until) => (await patch(
      `id=eq.${id}&status=in.(planned,generating)&or=(locked_until.is.null,locked_until.lt.${encodeURIComponent(now.toISOString())})`,
      { status: "generating", locked_until: until.toISOString() },
    ))[0] ?? null,
  };
};

// -- Plan refresh (pure diff) ---------------------------------------------------------------------

export const toLockedLundiSlots = (items: LundiItem[]): LundiLockedSlot[] =>
  items.filter((item) => !isRecomputableLundi(item)).map((item) => ({
    plannedPublishDate: item.planned_publish_date,
    status: item.status as LundiLockedSlot["status"],
    editionKey: item.edition_key,
  }));

/** Slots still recomputed whose race the admin chose. */
export const toPinnedLundiSlots = (items: LundiItem[]): LundiPinnedSlot[] =>
  items.filter((item) => isRecomputableLundi(item) && item.pinned && item.race_id).map((item) => ({
    plannedPublishDate: item.planned_publish_date,
    raceId: item.race_id as string,
    editionKey: item.edition_key,
    raceName: itemRaceName(item),
  }));

export type LundiPlanChanges = {
  inserts: Array<Record<string, unknown>>;
  updates: Array<{ id: string; patch: Record<string, unknown> }>;
  deletes: string[];
};

/**
 * Writes so the stored slots match the plan. Only slots from today on are recomputed; a past slot
 * still `planned` (never generated) becomes « too late », other past slots stay as history. The
 * `pinned` flag is never written here: only the admin sets it.
 */
export const diffLundiPlan = (items: LundiItem[], slots: LundiSlot[], today: string): LundiPlanChanges => {
  const byDay = new Map(items.map((item) => [item.planned_publish_date, item]));
  const changes: LundiPlanChanges = { inserts: [], updates: [], deletes: [] };
  const seen = new Set<string>();
  for (const slot of slots) {
    seen.add(slot.plannedPublishDate);
    const row = { planned_publish_date: slot.plannedPublishDate, race_id: slot.raceId, edition_key: slot.editionKey, status: slot.status, reason: slot.reason };
    const existing = byDay.get(slot.plannedPublishDate);
    if (!existing) {
      changes.inserts.push(row);
      continue;
    }
    if (!isRecomputableLundi(existing)) continue;
    if (existing.status !== row.status || existing.reason !== row.reason || existing.race_id !== row.race_id || existing.edition_key !== row.edition_key) {
      // A new race restarts the generation from the text.
      const raceChanged = existing.race_id !== row.race_id;
      changes.updates.push({ id: existing.id, patch: { ...row, error: null, ...(raceChanged ? { work: null, step: null, attempts: 0 } : {}) } });
    }
  }
  items.forEach((item) => {
    if (!isRecomputableLundi(item) || seen.has(item.planned_publish_date)) return;
    if (item.planned_publish_date >= today) changes.deletes.push(item.id);
    else if (item.status === "planned") changes.updates.push({ id: item.id, patch: { status: "skipped", reason: "too_late", error: null } });
  });
  return changes;
};

// -- Executor -------------------------------------------------------------------------------------

/** Thrown by a step when the slot can never be generated (skipped, not failed). */
export class LundiAutomationSkip extends Error {}

export type LundiWork = Record<string, unknown>;
export type LundiJobState = { id: string; status: string; message: string | null; created_at: string; updated_at: string };

export type LundiCatalog = {
  formats: LundiFormat[];
  /** Days taken by another publication: locked reel items and posts scheduled outside the lundi slots. */
  occupiedDates: string[];
  coveredRaceIds: string[];
};

export type LundiAutomationDeps = {
  now: () => Date;
  items: LundiItemRepository;
  getSettings: () => Promise<ReelAutomationSettings>;
  loadCatalog: (today: string, ownPostIds: Set<string>) => Promise<LundiCatalog>;
  /** Another slot on the same edition, or another reel of the series on the race. */
  hasDuplicate: (item: LundiItem) => Promise<boolean>;
  steps: {
    content: (item: LundiItem, settings: ReelAutomationSettings) => Promise<LundiWork>;
    render: (item: LundiItem, work: LundiWork, settings: ReelAutomationSettings) => Promise<string>;
  };
  getJobs: (ids: string[]) => Promise<Map<string, LundiJobState>>;
  isJobStale: (job: LundiJobState, nowMs: number) => boolean;
  ensureAutoDraft: (jobId: string) => Promise<{ id: string } | null>;
  schedulePost: (postId: string, localDateTime: string) => Promise<{ ok: true } | { ok: false; message: string }>;
};

const errorText = (error: unknown) => (error instanceof Error && error.message ? error.message : "Erreur inconnue.").slice(0, 1_000);

/** The series generates only with the general generation switch and its own. */
export const isLundiGenerationOn = (settings: Pick<ReelAutomationSettings, "generation_enabled" | "lundi_reel_enabled">) =>
  settings.generation_enabled && settings.lundi_reel_enabled;

/**
 * A finished draft is scheduled by itself only with the two general switches and the series' own
 * publication switch (off by default: the terrain words come from the web, so a human reads first).
 */
export const isLundiAutoPublishOn = (settings: Pick<ReelAutomationSettings, "generation_enabled" | "auto_publish_enabled" | "lundi_reel_enabled" | "lundi_reel_auto_publish">) =>
  isLundiGenerationOn(settings) && settings.auto_publish_enabled && settings.lundi_reel_auto_publish;

export const refreshLundiPlan = async (deps: LundiAutomationDeps, settings: ReelAutomationSettings, today: string) => {
  const items = await deps.items.list();
  // Nothing to plan and nothing stored: the series was never turned on (or its table is not there yet).
  if (!settings.lundi_reel_enabled && items.length === 0) return { slots: 0, inserted: 0, updated: 0, deleted: 0 };
  const ownPosts = new Set(items.flatMap((item) => (item.social_post_id ? [item.social_post_id] : [])));
  const catalog = settings.lundi_reel_enabled ? await deps.loadCatalog(today, ownPosts) : { formats: [], occupiedDates: [], coveredRaceIds: [] };
  const slots = planLundiReels(catalog.formats, toLockedLundiSlots(items), {
    today,
    leadDays: settings.lead_days,
    enabled: settings.lundi_reel_enabled,
    occupiedDates: catalog.occupiedDates,
    coveredRaceIds: catalog.coveredRaceIds,
    pinned: toPinnedLundiSlots(items),
  });
  const changes = diffLundiPlan(items, slots, today);
  await deps.items.insert(changes.inserts);
  for (const update of changes.updates) await deps.items.update(update.id, update.patch, LUNDI_RECOMPUTABLE_FILTER);
  await deps.items.remove(changes.deletes, LUNDI_RECOMPUTABLE_FILTER);
  return { slots: slots.length, inserted: changes.inserts.length, updated: changes.updates.length, deleted: changes.deletes.length };
};

export const getLundiPublishLocal = (item: Pick<LundiItem, "planned_publish_date">, settings: Pick<ReelAutomationSettings, "publish_time">) =>
  `${item.planned_publish_date}T${formatPublishTime(settings.publish_time)}`;

/** Renders in flight become drafts (then scheduled when the series publishes by itself) or failures. */
export const trackLundiRenders = async (deps: LundiAutomationDeps, settings: ReelAutomationSettings, items: LundiItem[]) => {
  const outcomes: Array<{ id: string; outcome: string }> = [];
  const rendering = items.filter((item) => item.status === "rendering" && item.render_job_id);
  const jobs = rendering.length ? await deps.getJobs(rendering.map((item) => item.render_job_id as string)) : new Map<string, LundiJobState>();
  const drafted = items.filter((item) => item.status === "drafted" && item.social_post_id);
  const nowMs = deps.now().getTime();
  for (const item of rendering) {
    const job = jobs.get(item.render_job_id as string);
    const guard = "status=eq.rendering";
    if (!job) {
      await deps.items.update(item.id, { status: "failed", error: "Le rendu a été supprimé." }, guard);
      outcomes.push({ id: item.id, outcome: "failed" });
    } else if (job.status === "failed") {
      await deps.items.update(item.id, { status: "failed", error: `Rendu en échec : ${job.message ?? "raison inconnue"}`.slice(0, 1_000) }, guard);
      outcomes.push({ id: item.id, outcome: "failed" });
    } else if (job.status === "done") {
      const draft = await deps.ensureAutoDraft(job.id).catch(() => null);
      if (!draft) {
        outcomes.push({ id: item.id, outcome: "waiting_draft" });
        continue;
      }
      const updated = await deps.items.update(item.id, { status: "drafted", social_post_id: draft.id, error: null }, guard);
      if (updated) drafted.push(updated);
      outcomes.push({ id: item.id, outcome: "drafted" });
    } else if (deps.isJobStale(job, nowMs)) {
      await deps.items.update(item.id, { status: "failed", error: "Le rendu ne donne plus de nouvelles." }, guard);
      outcomes.push({ id: item.id, outcome: "failed" });
    }
  }
  if (isLundiAutoPublishOn(settings)) {
    for (const item of drafted) {
      const result = await deps.schedulePost(item.social_post_id as string, getLundiPublishLocal(item, settings))
        .catch((error: unknown) => ({ ok: false as const, message: errorText(error) }));
      if (result.ok) {
        await deps.items.update(item.id, { status: "scheduled", error: null }, "status=eq.drafted");
        outcomes.push({ id: item.id, outcome: "scheduled" });
      } else if (item.error !== `Programmation automatique impossible : ${result.message}`) {
        await deps.items.update(item.id, { error: `Programmation automatique impossible : ${result.message}`.slice(0, 1_000) }, "status=eq.drafted");
        outcomes.push({ id: item.id, outcome: "schedule_failed" });
      }
    }
  }
  return outcomes;
};

/** Due slot (planned or mid-generation, with a race, lease free), the earliest first. */
export const pickDueLundi = (items: LundiItem[], settings: Pick<ReelAutomationSettings, "lead_days">, today: string, now: Date) =>
  items
    .filter((item) => (item.status === "planned" || item.status === "generating")
      && item.race_id !== null
      && addDays(item.planned_publish_date, -settings.lead_days) <= today
      && (!item.locked_until || Date.parse(item.locked_until) < now.getTime()))
    .sort((left, right) => left.planned_publish_date.localeCompare(right.planned_publish_date))[0] ?? null;

/** One step of the due slot: content (facts, web research, text), then voice + render with its automatic draft. */
export const advanceLundiItem = async (deps: LundiAutomationDeps, settings: ReelAutomationSettings, items: LundiItem[], today: string) => {
  const now = deps.now();
  const due = pickDueLundi(items, settings, today, now);
  if (!due) return null;
  const claimed = await deps.items.claim(due.id, now, new Date(now.getTime() + LUNDI_LEASE_MS));
  if (!claimed) return { id: due.id, step: due.step ?? "content", outcome: "busy" };
  const step = claimed.step ?? "content";
  const guard = "status=eq.generating";
  try {
    // A race the admin chose is generated even when the series already told it.
    if (!claimed.pinned && await deps.hasDuplicate(claimed)) {
      await deps.items.update(claimed.id, { status: "skipped", reason: "duplicate", step: null, locked_until: null, error: "Une course du lundi existe déjà pour cette course." }, guard);
      return { id: claimed.id, step, outcome: "duplicate" };
    }
    if (step === "content") {
      const work = await deps.steps.content(claimed, settings);
      await deps.items.update(claimed.id, { work, step: "render", attempts: 0, error: null, locked_until: null }, guard);
      return { id: claimed.id, step, outcome: "done" };
    }
    const jobId = await deps.steps.render(claimed, claimed.work ?? {}, settings);
    await deps.items.update(claimed.id, { status: "rendering", render_job_id: jobId, step: null, attempts: 0, error: null, locked_until: null }, guard);
    return { id: claimed.id, step, outcome: "done" };
  } catch (error) {
    if (error instanceof LundiAutomationSkip) {
      await deps.items.update(claimed.id, { status: "skipped", reason: "ineligible", step: null, locked_until: null, error: errorText(error) }, guard);
      return { id: claimed.id, step, outcome: "skipped" };
    }
    const attempts = claimed.attempts + 1;
    const failed = attempts >= LUNDI_MAX_ATTEMPTS;
    console.error("Lundi reel automation step failed", step, errorText(error));
    await deps.items.update(claimed.id, { step, attempts, error: errorText(error), locked_until: null, ...(failed ? { status: "failed" } : {}) }, guard);
    return { id: claimed.id, step, outcome: failed ? "failed" : "retry" };
  }
};

export const runLundiAutomationTick = async (deps: LundiAutomationDeps) => {
  const settings = await deps.getSettings();
  const today = parisToday(deps.now());
  const plan = await refreshLundiPlan(deps, settings, today);
  const tracked = await trackLundiRenders(deps, settings, await deps.items.list());
  if (!isLundiGenerationOn(settings)) return { generationEnabled: false, plan, tracked, advanced: null };
  const advanced = await advanceLundiItem(deps, settings, await deps.items.list(), today);
  return { generationEnabled: true, plan, tracked, advanced };
};
