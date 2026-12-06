import { countEmojis, findCopiedPhrase, findUnprovidedNumbers, REEL_CAPTION_MAX_CHARS, REEL_CAPTION_MAX_EMOJIS, REEL_CAPTION_MIN_EMOJIS, REEL_COVER_TEXT_MAX_WORDS, REEL_MAX_HASHTAGS, REEL_MIN_HASHTAGS, type ReelContent } from "../reel-content";
import { normalizeHashtags } from "../social-posts";
import { countWords } from "../video-script-prompt";
import { LUNDI_CHAPTER_NAMES, LUNDI_VOICE_MAX_CHARS, type LundiChapter, type LundiChapterId, type LundiSnapshot } from "./lundi-snapshot";

/**
 * Text of a « course du lundi » reel (pure): word budgets of the voice lines, the checks run on a
 * written draft, and the content stored with the render job so Publications pre-fills its draft.
 */

/**
 * Words a voice line may take: a chapter is a few seconds, the screen carries the figure. Measured
 * on the first real run (ElevenLabs v3 speaks about two words a second): the first budgets gave a
 * 47 s reel, these aim at 30 to 35 s.
 */
export const LUNDI_VOICE_MAX_WORDS: Record<LundiChapterId, number> = {
  hook: 10, where: 12, weather: 10, elevation: 10, terrain: 22, time: 16, finish: 11,
};
const WORD_TOLERANCE = 1.25;

export const LUNDI_HOOK_OPENING = "La course du lundi.";

/** Marker of the series in the stored reel text (`content.series`). */
export const LUNDI_REEL_SERIES = "lundi" as const;

/** Voice of the series (ElevenLabs v3, the automatic reels' expressiveness), in the studio and in the automation. */
export const LUNDI_VOICE_OPTIONS = { model: "v3", expressiveness: 0.9 } as const;

export type LundiWrittenText = {
  lines: Array<{ id: LundiChapterId; text: string }>;
  caption: string;
  hashtags: string[];
  coverText: string;
};

export type LundiTextCheck = LundiWrittenText & { problems: string[] };

const hasDigit = (text: string) => /\d/.test(text);

/** Figures are the catalogue's business: a research wording with a number in it is refused. */
export const isFigureFree = (text: string) => !hasDigit(text);

/**
 * Cleans a written draft and lists what breaks a rule: a missing or too long line, a figure that is
 * not on screen, a caption that rereads the voice, emojis, hashtags. Nothing is rewritten here.
 */
export const checkLundiText = (raw: LundiWrittenText, chapters: LundiChapter[], allowed: Array<string | number>): LundiTextCheck => {
  const problems: string[] = [];
  // The admin reads the name, the model the id: a problem carries both.
  const nameOf = (id: LundiChapterId) => `${LUNDI_CHAPTER_NAMES[id]} (${id})`;
  const lines = chapters.map((chapter) => {
    const text = (raw.lines.find((line) => line.id === chapter.id)?.text ?? "").trim().replace(/\s+/g, " ").slice(0, LUNDI_VOICE_MAX_CHARS);
    if (!text) problems.push(`Texte manquant pour le chapitre ${nameOf(chapter.id)}.`);
    const words = countWords(text);
    const max = LUNDI_VOICE_MAX_WORDS[chapter.id];
    if (words > max * WORD_TOLERANCE) problems.push(`${nameOf(chapter.id)} : ${words} mots pour ${max} au plus.`);
    const invented = findUnprovidedNumbers(text, allowed);
    if (invented.length) problems.push(`${nameOf(chapter.id)} cite des chiffres absents des données : ${invented.join(", ")}.`);
    return { id: chapter.id, text };
  });
  const hook = lines.find((line) => line.id === "hook")?.text ?? "";
  if (hook && !hook.toLowerCase().startsWith(LUNDI_HOOK_OPENING.toLowerCase())) problems.push(`L’accroche doit commencer par « ${LUNDI_HOOK_OPENING} ».`);

  const caption = raw.caption.trim().slice(0, REEL_CAPTION_MAX_CHARS);
  if (!caption) problems.push("Description manquante.");
  else {
    const invented = findUnprovidedNumbers(caption, allowed);
    if (invented.length) problems.push(`La description cite des chiffres absents des données : ${invented.join(", ")}.`);
    const emojis = countEmojis(caption);
    if (emojis < REEL_CAPTION_MIN_EMOJIS) problems.push(`La description manque d’emojis (${emojis}, au moins ${REEL_CAPTION_MIN_EMOJIS}).`);
    if (emojis > REEL_CAPTION_MAX_EMOJIS) problems.push(`Trop d’emojis dans la description (${emojis}, au plus ${REEL_CAPTION_MAX_EMOJIS}).`);
    const copied = findCopiedPhrase(caption, lines.filter((line) => line.id !== "finish").map((line) => line.text));
    if (copied) problems.push(`La description reprend la voix off (« ${copied} »).`);
    if (/#[\p{L}\p{N}_]/u.test(caption)) problems.push("Pas de hashtag dans le texte de la description.");
  }
  const hashtags = normalizeHashtags(raw.hashtags).slice(0, REEL_MAX_HASHTAGS);
  if (hashtags.length < REEL_MIN_HASHTAGS) problems.push(`Il faut ${REEL_MIN_HASHTAGS} à ${REEL_MAX_HASHTAGS} hashtags (${hashtags.length}).`);
  const coverText = raw.coverText.trim().slice(0, 200);
  if (countWords(coverText) > REEL_COVER_TEXT_MAX_WORDS) problems.push(`Le texte de couverture fait plus de ${REEL_COVER_TEXT_MAX_WORDS} mots.`);
  const inventedCover = findUnprovidedNumbers(coverText, allowed);
  if (inventedCover.length) problems.push(`Le texte de couverture cite des chiffres absents des données : ${inventedCover.join(", ")}.`);

  return { lines, caption: caption.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "$1").trim(), hashtags, coverText, problems };
};

/** The chapters with their voice lines set from a written text (a chapter without a line keeps its own). */
export const applyLundiLines = (chapters: LundiChapter[], lines: Array<{ id: LundiChapterId; text: string }>): LundiChapter[] =>
  chapters.map((chapter) => {
    const line = lines.find((candidate) => candidate.id === chapter.id);
    return line ? { ...chapter, voice: line.text } : chapter;
  });

/**
 * The reel content stored with the render job (`video_render_jobs.content`), in the shape the
 * highlights reels use, so the automatic Instagram draft is pre-filled the same way.
 */
export const assembleLundiReelContent = (snapshot: Pick<LundiSnapshot, "chapters">, text: { caption: string; hashtags: string[]; coverText: string }): ReelContent => {
  const voiced = snapshot.chapters.filter((chapter) => chapter.voice.trim());
  return {
    hook: (voiced.find((chapter) => chapter.id === "hook")?.voice ?? "").trim().slice(0, 300),
    script_segments: voiced.map((chapter) => ({ highlight_id: `lundi-${chapter.id}`, text: chapter.voice.trim().slice(0, 600) })),
    cta: (voiced.find((chapter) => chapter.id === "finish")?.voice ?? "").trim().slice(0, 300),
    caption: text.caption.trim().slice(0, REEL_CAPTION_MAX_CHARS),
    hashtags: normalizeHashtags(text.hashtags).slice(0, REEL_MAX_HASHTAGS),
    cover_text: text.coverText.trim().slice(0, 200),
    series: LUNDI_REEL_SERIES,
  };
};
