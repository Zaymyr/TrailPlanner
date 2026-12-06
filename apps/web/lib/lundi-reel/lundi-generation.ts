import "server-only";

import { z } from "zod";

import { pickPoolVoice } from "../../app/admin/video-generator/voice-pool";
import { isoWeekNumber } from "../carousels/carousel-format";
import { isInstagramPublishDryRun } from "../instagram/config";
import { createReelAutomationRepository, toParisDay, type ReelAutomationSettings } from "../reel-automation";
import { addDays, getEditionKey, getFormatDate, REEL_DUPLICATE_WINDOW_DAYS } from "../reel-planner";
import { synthesizeNarration } from "../reel-voice";
import { createAutoDraftForRenderJob } from "../social-post-auto-draft";
import { createSocialPostRepository, scheduleSocialPostDraft } from "../social-posts";
import type { SupabaseServiceConfig } from "../supabase";
import { getRenderJob, getVideoRenderConfig, isRenderJobStale, launchSnapshotRender } from "../video-render";
import { listPoolVoices } from "../video-voices";
import {
  createLundiItemRepository,
  LundiAutomationSkip,
  type LundiAutomationDeps,
  type LundiCatalog,
  type LundiItem,
  type LundiJobState,
  type LundiWork,
} from "./lundi-automation";
import { applyLundiLines, assembleLundiReelContent, LUNDI_REEL_SERIES, LUNDI_VOICE_OPTIONS } from "./lundi-content";
import { loadLundiForecast, loadLundiGhostNames, loadLundiRace, LundiUnavailable, type LundiRace } from "./lundi-data";
import { buildLundiChapters, collectLundiAllowedNumbers, getLundiRaceLabel } from "./lundi-facts";
import { LUNDI_HORIZON_DAYS, LUNDI_LOOKAHEAD_WEEKS, lundiRaceName, type LundiFormat } from "./lundi-planner";
import { getLundiRenderProblems, LUNDI_SNAPSHOT_KIND, LUNDI_VIDEO_SIZE, lundiChapterSchema, lundiSnapshotSchema } from "./lundi-snapshot";
import { researchLundiTerrain, writeLundiText } from "./lundi-writer";

/**
 * Server side of the automatic « course du lundi »: the catalogue the slot planner needs and the two
 * steps of a slot, with the same calls as the studio (facts, web research, text, voice, background
 * render with an automatic draft).
 */

const headers = (supabase: SupabaseServiceConfig) => ({ apikey: supabase.supabaseServiceRoleKey, Authorization: `Bearer ${supabase.supabaseServiceRoleKey}` });

const read = async (supabase: SupabaseServiceConfig, path: string) => {
  const response = await fetch(`${supabase.supabaseUrl}/rest/v1/${path}`, { headers: headers(supabase), cache: "no-store" });
  if (!response.ok) throw new Error(`Lecture du catalogue impossible (${response.status}).`);
  return response.json() as Promise<unknown>;
};

const catalogRaceSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  distance_km: z.coerce.number().nullable(),
  elevation_gain_m: z.coerce.number().nullable(),
  participation_mode: z.string().nullable().optional(),
  is_live: z.boolean().nullable(),
  race_date: z.string().nullable(),
  event_id: z.string().uuid().nullable(),
  edition_id: z.string().uuid().nullable(),
  race_events: z.object({ name: z.string().nullable().optional(), race_date: z.string().nullable().optional(), location_country_code: z.string().nullable().optional() }).nullable().optional(),
  edition: z.object({ start_date: z.string().nullable() }).nullable().optional(),
});

const CATALOG_SELECT = "id,name,distance_km,elevation_gain_m,participation_mode,is_live,race_date,event_id,edition_id,race_events(name,race_date,location_country_code)";
const EDITION = "edition:race_event_editions!races_edition_id_fkey";

const toLundiFormat = (race: z.infer<typeof catalogRaceSchema>): LundiFormat | null => {
  if (!race.distance_km || race.distance_km <= 0) return null;
  const countryCode = race.race_events?.location_country_code;
  return {
    raceId: race.id,
    name: race.name,
    distanceKm: race.distance_km,
    elevationGainM: race.elevation_gain_m,
    isLive: Boolean(race.is_live),
    participationMode: race.participation_mode ?? null,
    raceDate: race.race_date,
    editionStartDate: race.edition?.start_date ?? null,
    eventDate: race.race_events?.race_date ?? null,
    eventId: race.event_id,
    editionId: race.edition_id,
    eventName: race.race_events?.name ?? null,
    abroad: Boolean(countryCode && countryCode !== "FR"),
  };
};

/** Non-failed renders of the series on these races since `since` (the marker is in the stored reel text). */
const loadLundiRenders = async (supabase: SupabaseServiceConfig, filter: string, since: string) =>
  z.array(z.object({ id: z.string(), race_id: z.string().nullable() })).parse(await read(supabase,
    `video_render_jobs?${filter}&status=neq.failed&content->>series=eq.${LUNDI_REEL_SERIES}&created_at=gte.${since}&select=id,race_id&limit=1000`));

/** Everything `planLundiReels` needs, for the Mondays from `today` to the horizon. */
export const loadLundiCatalog = async (supabase: SupabaseServiceConfig, today: string, ownPostIds: Set<string>): Promise<LundiCatalog> => {
  const to = addDays(today, LUNDI_HORIZON_DAYS + LUNDI_LOOKAHEAD_WEEKS * 7);
  const [own, byEdition, renders, reelItems, scheduled] = await Promise.all([
    read(supabase, `races?is_live=eq.true&race_date=gte.${today}&race_date=lte.${to}&select=${CATALOG_SELECT},${EDITION}(start_date)&limit=5000`),
    read(supabase, `races?is_live=eq.true&race_date=is.null&edition.start_date=gte.${today}&edition.start_date=lte.${to}&select=${CATALOG_SELECT},${EDITION}!inner(start_date)&limit=5000`),
    loadLundiRenders(supabase, "race_id=not.is.null", addDays(today, -REEL_DUPLICATE_WINDOW_DAYS)),
    read(supabase, "reel_automation_items?status=in.(generating,rendering,drafted,scheduled)&select=planned_publish_date,social_post_id&limit=1000"),
    read(supabase, "social_posts?status=in.(scheduled,publishing)&scheduled_at=not.is.null&select=id,scheduled_at&limit=1000"),
  ]);
  const formats = [...z.array(catalogRaceSchema).parse(own), ...z.array(catalogRaceSchema).parse(byEdition)]
    .flatMap((race) => { const format = toLundiFormat(race); return format ? [format] : []; });
  const reelRows = z.array(z.object({ planned_publish_date: z.string(), social_post_id: z.string().nullable() })).parse(reelItems);
  const reelPosts = new Set(reelRows.flatMap((row) => (row.social_post_id ? [row.social_post_id] : [])));
  return {
    formats,
    coveredRaceIds: renders.flatMap((row) => (row.race_id ? [row.race_id] : [])),
    occupiedDates: [
      ...reelRows.map((row) => row.planned_publish_date.slice(0, 10)),
      ...z.array(z.object({ id: z.string(), scheduled_at: z.string() })).parse(scheduled)
        .filter((row) => !ownPostIds.has(row.id) && !reelPosts.has(row.id))
        .map((row) => toParisDay(row.scheduled_at)),
    ],
  };
};

/** What the content step hands to the render step, stored in `lundi_reel_items.work` (no audio). */
export const lundiWorkSchema = z.object({
  raceLabel: z.string(),
  title: z.string(),
  chapters: z.array(lundiChapterSchema),
  text: z.object({ caption: z.string(), hashtags: z.array(z.string()), coverText: z.string() }),
  sources: z.array(z.string()).default([]),
});

const requireEnv = (name: string, message: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(message);
  return value;
};

const loadRaceOrSkip = async (supabase: SupabaseServiceConfig, raceId: string): Promise<LundiRace> => {
  try {
    return await loadLundiRace(supabase, raceId);
  } catch (error) {
    if (error instanceof LundiUnavailable) throw new LundiAutomationSkip(error.message);
    throw error;
  }
};

/**
 * Step 1: the facts of the race, its forecast when there is one, the terrain words found on the web
 * (none when the research fails: the difficulty level is then the title) and the written text. A
 * text that still breaks a rule after its revision is not kept: the step is retried, then the slot
 * fails and the reel is made by hand in the studio.
 */
export const runLundiContentStep = async (supabase: SupabaseServiceConfig, item: LundiItem): Promise<LundiWork> => {
  requireEnv("ANTHROPIC_API_KEY", "ANTHROPIC_API_KEY absent : la rédaction par IA n’est pas configurée.");
  if (!item.race_id) throw new LundiAutomationSkip("Créneau sans course.");
  const race = await loadRaceOrSkip(supabase, item.race_id);
  if (race.raceDate < item.planned_publish_date) throw new LundiAutomationSkip("La course a lieu avant ce lundi.");
  const [ghostNames, weather, research] = await Promise.all([
    loadLundiGhostNames(supabase, race),
    loadLundiForecast(supabase, race.raceId),
    researchLundiTerrain(race),
  ]);
  if (!research.ok) console.warn("Lundi reel research failed", research.message);
  const found = research.ok ? research.value : null;
  const chapters = buildLundiChapters({ race, ghostNames, forecast: weather.forecast, terrain: found ? { hero: found.hero, details: found.details } : null })
    // The bib number is the week of the publication Monday: two Mondays about races of the same week never share it.
    .map((chapter) => (chapter.id === "hook" ? { ...chapter, weekNumber: isoWeekNumber(item.planned_publish_date) } : chapter));
  const text = await writeLundiText({ race, chapters, terrainFacts: found?.facts ?? [], allowed: collectLundiAllowedNumbers(race, chapters) });
  if (!text.ok) throw new Error(text.message);
  if (text.value.problems.length) throw new Error(`Texte à revoir : ${text.value.problems.join(" ")}`);
  return lundiWorkSchema.parse({
    raceLabel: getLundiRaceLabel(race),
    title: `La course du lundi · ${race.shortName}`,
    chapters: applyLundiLines(chapters, text.value.lines),
    text: { caption: text.value.caption, hashtags: text.value.hashtags, coverText: text.value.coverText },
    sources: (found?.sources ?? []).map((source) => source.url).slice(0, 8),
  });
};

/**
 * Step 2: a random active pool voice says every chapter, the composition is checked like the
 * studio's « Lancer le rendu », then the render starts with its automatic draft. The audio only
 * lives in the uploaded composition, never in the slot row.
 */
export const runLundiRenderStep = async (
  supabase: SupabaseServiceConfig,
  request: Request,
  item: LundiItem,
  rawWork: LundiWork,
  userId: string | null,
): Promise<string> => {
  const config = getVideoRenderConfig();
  if (!config) throw new Error("Rendu en arrière-plan non configuré (variables Google Cloud absentes).");
  const apiKey = requireEnv("ELEVENLABS_API_KEY", "ELEVENLABS_API_KEY absent : la voix off n’est pas configurée.");
  if (!item.race_id) throw new LundiAutomationSkip("Créneau sans course.");
  const parsed = lundiWorkSchema.safeParse(rawWork);
  if (!parsed.success) throw new Error("Données de génération illisibles : relance depuis le texte.");
  const work = parsed.data;

  const voice = pickPoolVoice((await listPoolVoices(supabase)).filter((candidate) => candidate.active), null);
  const items = work.chapters.filter((chapter) => chapter.voice.trim()).map((chapter) => ({ id: chapter.id, text: chapter.voice.trim() }));
  const narration = await synthesizeNarration({ voiceId: voice?.voiceId ?? null, items, ...LUNDI_VOICE_OPTIONS }, apiKey);
  if (!narration.ok) throw new Error(narration.message);

  const snapshot = lundiSnapshotSchema.parse({
    kind: LUNDI_SNAPSHOT_KIND,
    version: 1,
    raceId: item.race_id,
    raceLabel: work.raceLabel,
    chapters: work.chapters,
    voiceClips: narration.clips,
  });
  const problems = getLundiRenderProblems(snapshot);
  if (problems.length) throw new Error(`Composition incomplète : ${problems.join(" ")}`);
  return launchSnapshotRender({
    supabase,
    config,
    request,
    snapshot,
    job: { race_id: item.race_id, race_title: work.title, ...LUNDI_VIDEO_SIZE, created_by: userId, content: assembleLundiReelContent(snapshot, work.text), auto_draft: true },
  });
};

/** The format the admin puts on a slot (« Changer de course »): its edition key and name, or why it cannot be. */
export const describeLundiPin = async (supabase: SupabaseServiceConfig, raceId: string, slotDay: string) => {
  const [race] = z.array(catalogRaceSchema).parse(await read(supabase, `races?id=eq.${raceId}&select=${CATALOG_SELECT},${EDITION}(start_date)&limit=1`));
  const format = race ? toLundiFormat(race) : null;
  if (!format) return { ok: false as const, message: "Course introuvable ou sans distance." };
  const date = getFormatDate(format);
  if (!date) return { ok: false as const, message: "Date de course inconnue : complète la fiche de la course." };
  if (date < slotDay) return { ok: false as const, message: "Cette course a lieu avant ce lundi." };
  return { ok: true as const, editionKey: getEditionKey(format), raceName: lundiRaceName(format) };
};

const jobStateOf = (job: NonNullable<Awaited<ReturnType<typeof getRenderJob>>>): LundiJobState =>
  ({ id: job.id, status: job.status, message: job.message, created_at: job.created_at, updated_at: job.updated_at });

/** The executor's dependencies on the real services, for the cron route and the admin routes. */
export const createLundiAutomationDeps = (supabase: SupabaseServiceConfig, request: Request): LundiAutomationDeps => {
  const posts = createSocialPostRepository(supabase);
  const items = createLundiItemRepository(supabase);
  const userOf = (settings: ReelAutomationSettings) => settings.updated_by;
  return {
    now: () => new Date(),
    items,
    getSettings: () => createReelAutomationRepository(supabase).getSettings(),
    loadCatalog: (today, ownPostIds) => loadLundiCatalog(supabase, today, ownPostIds),
    hasDuplicate: async (item) => {
      if (!item.race_id) return false;
      const all = await items.list();
      const sameEdition = all.some((other) => other.id !== item.id && item.edition_key !== null && other.edition_key === item.edition_key
        && ["generating", "rendering", "drafted", "scheduled"].includes(other.status));
      if (sameEdition) return true;
      const renders = await loadLundiRenders(supabase, `race_id=eq.${item.race_id}`, addDays(item.planned_publish_date, -REEL_DUPLICATE_WINDOW_DAYS));
      return renders.some((render) => render.id !== item.render_job_id);
    },
    steps: {
      content: (item) => runLundiContentStep(supabase, item),
      render: (item, work, settings) => runLundiRenderStep(supabase, request, item, work, userOf(settings)),
    },
    getJobs: async (ids) => {
      const jobs = await Promise.all(ids.map((id) => getRenderJob(supabase, id)));
      return new Map(jobs.flatMap((job) => (job ? [[job.id, jobStateOf(job)] as const] : [])));
    },
    isJobStale: (job, nowMs) => isRenderJobStale(job as Parameters<typeof isRenderJobStale>[0], nowMs),
    ensureAutoDraft: async (jobId) => {
      const existing = await posts.findAutoDraft(jobId);
      if (existing) return { id: existing.id };
      // The completion route creates it; this repairs a draft that failed there.
      const job = await getRenderJob(supabase, jobId);
      if (!job || job.status !== "done") return null;
      const created = await createAutoDraftForRenderJob(supabase, job, posts);
      return created ? { id: created.post.id } : null;
    },
    schedulePost: async (postId, local) => {
      const post = await posts.get(postId);
      if (!post) return { ok: false, message: "Brouillon introuvable." };
      const job = post.video_job_id ? await getRenderJob(supabase, post.video_job_id) : null;
      const result = await scheduleSocialPostDraft({ posts, post, finishedAt: job?.status === "done" ? job.finished_at : null, local, dryRun: isInstagramPublishDryRun() });
      return result.ok ? { ok: true } : { ok: false, message: result.message ?? "Le brouillon a changé entre-temps." };
    },
  };
};
