import { z } from "zod";

/**
 * « La course du lundi »: a short chaptered reel about one race, drawn without a GPX (name, date,
 * place, distance, D+, estimated time, optional forecast, one web-sourced terrain line). This file
 * is the composition the admin edits and the render page replays: plain data, no I/O.
 * See docs/05-integrations/lundi-reel.md.
 */

export const LUNDI_SNAPSHOT_KIND = "lundi";
export const LUNDI_VIDEO_SIZE = { width: 1080, height: 1920 } as const;
/** The frame is laid out at half the video size and rasterised at density 2, like the 3D reels. */
export const LUNDI_FRAME_SIZE = { width: 540, height: 960 } as const;
export const LUNDI_FPS = 30;

export const LUNDI_CHAPTER_IDS = ["hook", "where", "weather", "elevation", "terrain", "time", "finish"] as const;
export type LundiChapterId = (typeof LUNDI_CHAPTER_IDS)[number];

/** Chapters between the hook and the finish: each one is a post on the bottom track. */
export const LUNDI_TRACK_LABELS: Record<Exclude<LundiChapterId, "hook" | "finish">, string> = {
  where: "OÙ · QUAND",
  weather: "MÉTÉO",
  elevation: "DÉNIVELÉ",
  terrain: "TERRAIN",
  time: "TEMPS",
};

/** Names of the chapters in the admin studio. */
export const LUNDI_CHAPTER_NAMES: Record<LundiChapterId, string> = {
  hook: "Accroche",
  where: "Où et quand",
  weather: "Météo",
  elevation: "Dénivelé",
  terrain: "Terrain",
  time: "Temps estimé",
  finish: "Arrivée",
};

export const LUNDI_VOICE_MAX_CHARS = 400;

const label = (max: number) => z.string().trim().min(1).max(max);
const voice = z.string().trim().max(LUNDI_VOICE_MAX_CHARS);

const hookSchema = z.object({
  id: z.literal("hook"),
  voice,
  /** ISO week of the publication Monday: the bib number. */
  weekNumber: z.number().int().min(1).max(53),
  /** The name the roller settles on, written as on a bib. */
  name: label(28),
  /** Other real catalogue races the roller passes before it settles. */
  ghosts: z.array(label(28)).max(2),
});

const whereSchema = z.object({
  id: z.literal("where"),
  voice,
  name: label(60),
  /** Whole kilometres as announced by the race record, without the unit. */
  distance: label(8),
  /** « SAM. 20 MARS · PARIS ». */
  plate: label(44),
});

const weatherSchema = z.object({
  id: z.literal("weather"),
  voice,
  /** « 8 °C ». */
  temperature: label(8),
  /** « AU DÉPART · 10 H 30 ». */
  caption: label(36),
  verdict: label(28),
  attribution: label(80),
});

export const LUNDI_ELEVATION_LEVELS = ["ROULANT", "VALLONNÉ", "RAIDE", "TRÈS RAIDE"] as const;

const elevationSchema = z.object({
  id: z.literal("elevation"),
  voice,
  /** Announced D+ in metres, grouped (« 1 200 »), without the unit. */
  gain: label(8),
  /** Index in LUNDI_ELEVATION_LEVELS. */
  level: z.number().int().min(0).max(3),
  /** « ROULANT · 15 M PAR KM ». */
  support: label(36),
});

export const LUNDI_DIFFICULTY_LEVELS = ["ACCESSIBLE", "SOUTENU", "EXIGEANT", "TRÈS EXIGEANT"] as const;

const terrainSchema = z.object({
  id: z.literal("terrain"),
  voice,
  /** Two or three words, from the web research or typed by the admin. */
  hero: label(32),
  /** Up to three short details (a place, the kind of paths, how technical), shown one after the other. */
  details: z.array(label(26)).max(3),
  /** How hard the course is, from the catalogue's distance and D+; null without a D+. */
  difficulty: z.object({
    /** Index in LUNDI_DIFFICULTY_LEVELS. */
    level: z.number().int().min(0).max(3),
    /** « EXIGEANT · 94 KM-EFFORT ». */
    label: label(40),
  }).nullable(),
});

const timeSchema = z.object({
  id: z.literal("time"),
  voice,
  /** « 10 h »: the middle reference level, where the gauge settles. */
  hero: label(8),
  /** « 8 h » and « 13 h »: the fastest and the slowest reference levels, the two ends of the gauge. */
  fast: label(8),
  slow: label(8),
  /** The invitation under the gauge (« TON TEMPS À TOI : DANS L’APPLI »). */
  support: label(44),
});

const finishSchema = z.object({ id: z.literal("finish"), voice });

export const lundiChapterSchema = z.discriminatedUnion("id", [
  hookSchema, whereSchema, weatherSchema, elevationSchema, terrainSchema, timeSchema, finishSchema,
]);
export type LundiChapter = z.infer<typeof lundiChapterSchema>;
export type LundiChapterOf<Id extends LundiChapterId> = Extract<LundiChapter, { id: Id }>;

export const lundiVoiceClipSchema = z.object({
  id: z.enum(LUNDI_CHAPTER_IDS),
  /** The voice line the audio was generated from: the clip is stale once the line changes. */
  text: z.string().max(LUNDI_VOICE_MAX_CHARS),
  audioBase64: z.string().min(1),
  durationMs: z.number().positive().max(60_000),
  characterEndMs: z.array(z.number()).optional(),
  characterStartMs: z.array(z.number()).optional(),
});
export type LundiVoiceClip = z.infer<typeof lundiVoiceClipSchema>;

const ORDER = new Map(LUNDI_CHAPTER_IDS.map((id, index) => [id, index]));

export const lundiSnapshotSchema = z.object({
  kind: z.literal(LUNDI_SNAPSHOT_KIND),
  version: z.literal(1),
  raceId: z.string().uuid(),
  /** Top line of every chapter (« ECOTRAIL PARIS »). */
  raceLabel: label(32),
  chapters: z.array(lundiChapterSchema).min(3).max(LUNDI_CHAPTER_IDS.length),
  voiceClips: z.array(lundiVoiceClipSchema).max(LUNDI_CHAPTER_IDS.length),
}).superRefine((snapshot, context) => {
  const ids = snapshot.chapters.map((chapter) => chapter.id);
  const sorted = ids.every((id, index) => index === 0 || (ORDER.get(ids[index - 1]) ?? 0) < (ORDER.get(id) ?? 0));
  if (!sorted) context.addIssue({ code: "custom", message: "Chapitres en désordre ou en double." });
  if (ids[0] !== "hook" || ids[ids.length - 1] !== "finish") context.addIssue({ code: "custom", message: "Le reel commence par l’accroche et finit par l’arrivée." });
});
export type LundiSnapshot = z.infer<typeof lundiSnapshotSchema>;

/** True for the JSON of a « course du lundi » composition: the render page reads this before parsing. */
export const isLundiSnapshot = (value: unknown): boolean =>
  typeof value === "object" && value !== null && (value as { kind?: unknown }).kind === LUNDI_SNAPSHOT_KIND;

export const parseLundiSnapshot = (value: unknown): LundiSnapshot => {
  const parsed = lundiSnapshotSchema.safeParse(value);
  if (!parsed.success) throw new Error(`Composition du reel illisible : ${parsed.error.issues[0]?.message ?? "format inattendu"}.`);
  return parsed.data;
};

export const getLundiChapter = <Id extends LundiChapterId>(snapshot: Pick<LundiSnapshot, "chapters">, id: Id) =>
  snapshot.chapters.find((chapter): chapter is LundiChapterOf<Id> => chapter.id === id) ?? null;

/** The clip of a chapter, only while it still matches the chapter's voice line. */
export const getFreshLundiClip = (snapshot: Pick<LundiSnapshot, "voiceClips">, chapter: LundiChapter) =>
  snapshot.voiceClips.find((clip) => clip.id === chapter.id && clip.text === chapter.voice.trim()) ?? null;

/** What stops a render: an empty voice line, or a line whose audio is missing or stale. */
export const getLundiRenderProblems = (snapshot: LundiSnapshot): string[] => {
  const problems: string[] = [];
  for (const chapter of snapshot.chapters) {
    if (!chapter.voice.trim()) problems.push(`Texte de la voix manquant : ${LUNDI_CHAPTER_NAMES[chapter.id]}.`);
    else if (!getFreshLundiClip(snapshot, chapter)) problems.push(`Voix à générer : ${LUNDI_CHAPTER_NAMES[chapter.id]}.`);
  }
  return problems;
};
