import { z } from "zod";

import type { LundiRaceOption } from "../../../lib/lundi-reel/lundi-data";
import type { LundiRaceFacts } from "../../../lib/lundi-reel/lundi-facts";
import { LUNDI_VOICE_OPTIONS, type LundiTextCheck } from "../../../lib/lundi-reel/lundi-content";
import { LUNDI_CHAPTER_IDS, LUNDI_VIDEO_SIZE, lundiChapterSchema, type LundiChapter, type LundiSnapshot, type LundiVoiceClip } from "../../../lib/lundi-reel/lundi-snapshot";
import type { LundiResearch } from "../../../lib/lundi-reel/lundi-writer";
import type { ReelContent } from "../../../lib/reel-content";
import { narrationVoiceResponseSchema } from "../../../lib/video-narration";

/** Browser calls of the « course du lundi » studio: each resolves with its data or rejects with a French message. */

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => null)) as { message?: unknown } | null;
  return typeof payload?.message === "string" ? payload.message : fallback;
};

const call = async (accessToken: string, path: string, init: { method?: string; body?: unknown }, fallback: string) => {
  const response = await fetch(path, {
    method: init.method ?? "POST",
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(await readMessage(response, fallback));
  return response.json() as Promise<unknown>;
};

export const searchRaces = async (accessToken: string, query: string, signal?: AbortSignal) => {
  const response = await fetch(`/api/admin/lundi-reel/races?q=${encodeURIComponent(query)}`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal });
  if (!response.ok) throw new Error(await readMessage(response, "Recherche de course impossible."));
  return ((await response.json()) as { races: LundiRaceOption[] }).races;
};

const preparedSchema = z.object({ raceLabel: z.string(), chapters: z.array(lundiChapterSchema), notes: z.array(z.string()) });
export type LundiPrepared = { race: LundiRaceFacts; raceLabel: string; chapters: LundiChapter[]; notes: string[] };

export const prepareReel = async (accessToken: string, raceId: string): Promise<LundiPrepared> => {
  const payload = (await call(accessToken, "/api/admin/lundi-reel/prepare", { body: { raceId } }, "Préparation du reel impossible.")) as { race: LundiRaceFacts };
  return { ...preparedSchema.parse(payload), race: payload.race };
};

export const researchTerrain = async (accessToken: string, raceId: string) =>
  (await call(accessToken, "/api/admin/lundi-reel/research", { body: { raceId } }, "Recherche impossible.")) as LundiResearch;

export const writeText = async (accessToken: string, body: { raceId: string; chapters: LundiChapter[]; terrainFacts: string[] }) =>
  (await call(accessToken, "/api/admin/lundi-reel/text", { body }, "Rédaction impossible.")) as LundiTextCheck;

const isChapterId = (value: string): value is LundiVoiceClip["id"] => (LUNDI_CHAPTER_IDS as readonly string[]).includes(value);

/** Voice of every chapter through the reels' voice route (ElevenLabs v3, the automatic reels' expressiveness). */
export const synthesizeVoice = async (accessToken: string, voiceId: string | null, chapters: LundiChapter[]): Promise<LundiVoiceClip[]> => {
  const items = chapters.filter((chapter) => chapter.voice.trim()).map((chapter) => ({ id: chapter.id, text: chapter.voice.trim() }));
  if (!items.length) throw new Error("Aucun texte à dire : rédige d’abord le texte.");
  const payload = await call(accessToken, "/api/admin/video-generator/voice", { body: { voiceId, ...LUNDI_VOICE_OPTIONS, items } }, "La voix n’a pas pu être générée.");
  const parsed = narrationVoiceResponseSchema.safeParse(payload);
  if (!parsed.success) throw new Error("Réponse de voix invalide.");
  return parsed.data.clips.flatMap((clip) => (isChapterId(clip.id) ? [{ ...clip, id: clip.id }] : []));
};

/**
 * Background render on Google Cloud through the reels' routes: creates the job (with the text that
 * pre-fills the Instagram draft), uploads the composition to Cloud Storage, then starts it.
 */
export const launchLundiRender = async ({ accessToken, snapshot, title, content }: { accessToken: string; snapshot: LundiSnapshot; title: string; content: ReelContent }) => {
  const created = (await call(accessToken, "/api/admin/video-generator/render-jobs", {
    body: { raceId: snapshot.raceId, raceTitle: title.slice(0, 200), ...LUNDI_VIDEO_SIZE, content, autoDraft: true },
  }, "Le rendu n’a pas pu être créé.")) as { job: { id: string }; inputUploadUrl: string };
  const uploaded = await fetch(created.inputUploadUrl, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(snapshot) });
  if (!uploaded.ok) throw new Error(`L’envoi de la composition a échoué (${uploaded.status}).`);
  await call(accessToken, `/api/admin/video-generator/render-jobs/${created.job.id}/start`, {}, "Le rendu n’a pas pu démarrer.");
  return { jobId: created.job.id };
};
