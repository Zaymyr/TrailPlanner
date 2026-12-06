import { estimateNarrationMs, stripVoiceTags } from "../../app/admin/video-generator/route-story";
import { buildSubtitleGroups } from "../../app/admin/video-generator/subtitle-groups";
import { getFreshLundiClip, type LundiChapter, type LundiChapterId, type LundiSnapshot } from "./lundi-snapshot";

/**
 * Timeline of a « course du lundi » reel: every chapter lasts as long as its voice line (real clip
 * duration once the voice exists, an estimate before), never less than a floor. Everything the frame
 * shows is a pure function of the time, so the preview and the frame-by-frame export agree.
 */

const CHAPTER_MIN_MS: Partial<Record<LundiChapterId, number>> = { hook: 3_000, finish: 3_200 };
const DEFAULT_CHAPTER_MIN_MS = 3_000;
/** Silence before the voice of a chapter, while its post lights up. */
export const LUNDI_VOICE_LEAD_MS = 350;
const VOICE_TAIL_MS = 450;
/** The end card stays on screen after the last word (the reels' 2 s hold). */
const FINISH_HOLD_MS = 2_000;

export type LundiSubtitle = { text: string; startMs: number; endMs: number };

export type LundiSegment = {
  id: LundiChapterId;
  chapter: LundiChapter;
  index: number;
  startMs: number;
  endMs: number;
  voiceStartMs: number;
  voiceMs: number;
  /** True when the duration comes from a generated clip, false for the reading-speed estimate. */
  voiced: boolean;
};

export type LundiTimeline = { totalMs: number; segments: LundiSegment[]; subtitles: LundiSubtitle[] };

const subtitlesOf = (text: string, startMs: number, durationMs: number, alignment?: { characterEndMs?: number[]; characterStartMs?: number[] }): LundiSubtitle[] => {
  const { text: shown, rawIndex } = stripVoiceTags(text);
  if (!shown) return [];
  return buildSubtitleGroups({
    shown,
    rawIndex,
    rawOffset: text.length - text.trimStart().length,
    rawLength: text.trim().length,
    durationMs,
    characterEndMs: alignment?.characterEndMs,
    characterStartMs: alignment?.characterStartMs,
  }).map((group) => ({ text: group.text, startMs: startMs + group.startMs, endMs: startMs + group.endMs }));
};

export const buildLundiTimeline = (snapshot: Pick<LundiSnapshot, "chapters" | "voiceClips">): LundiTimeline => {
  const segments: LundiSegment[] = [];
  const subtitles: LundiSubtitle[] = [];
  let cursor = 0;
  snapshot.chapters.forEach((chapter, index) => {
    const clip = getFreshLundiClip(snapshot, chapter);
    const voiceMs = clip?.durationMs ?? estimateNarrationMs(chapter.voice);
    const spoken = voiceMs > 0 ? LUNDI_VOICE_LEAD_MS + voiceMs + (chapter.id === "finish" ? FINISH_HOLD_MS : VOICE_TAIL_MS) : 0;
    const duration = Math.round(Math.max(CHAPTER_MIN_MS[chapter.id] ?? DEFAULT_CHAPTER_MIN_MS, spoken));
    const voiceStartMs = cursor + LUNDI_VOICE_LEAD_MS;
    segments.push({ id: chapter.id, chapter, index, startMs: cursor, endMs: cursor + duration, voiceStartMs, voiceMs, voiced: Boolean(clip) });
    subtitles.push(...subtitlesOf(chapter.voice, voiceStartMs, voiceMs, clip ?? undefined));
    cursor += duration;
  });
  return { totalMs: cursor, segments, subtitles };
};

/** Voice cues of the soundtrack: one per chapter that has a fresh clip. */
export const getLundiVoiceCues = (timeline: LundiTimeline) =>
  timeline.segments.filter((segment) => segment.voiced).map((segment) => ({ beatId: segment.id, startMs: segment.voiceStartMs }));

// ---------------------------------------------------------------------------------------------
// Frame state

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeOutCubic = (value: number) => 1 - (1 - clamp01(value)) ** 3;
export const easeInOutCubic = (value: number) => {
  const t = clamp01(value);
  return t < 0.5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2;
};

/** Track geometry in frame units (540 wide): the start, one post per middle chapter, the flag. */
export const LUNDI_TRACK = { startX: 24, finishX: 500 } as const;

export const getLundiPostXs = (chapterCount: number) => {
  const posts = Math.max(0, chapterCount - 2);
  const step = (LUNDI_TRACK.finishX - LUNDI_TRACK.startX) / (posts + 1);
  return Array.from({ length: posts }, (_, index) => Math.round(LUNDI_TRACK.startX + step * (index + 1)));
};

/** X of the runner dot when a chapter is reached: start for the hook, its post, the flag at the end. */
const anchorX = (timeline: LundiTimeline, index: number) => {
  const posts = getLundiPostXs(timeline.segments.length);
  if (index <= 0) return LUNDI_TRACK.startX;
  if (index >= timeline.segments.length - 1) return LUNDI_TRACK.finishX;
  return posts[index - 1];
};

const RUNNER_TRAVEL_MS = 450;
const ENTER_MS = 320;
const EXIT_MS = 220;
/** When each of the (at most three) blocks of a chapter comes in, after the chapter starts. */
const REVEAL_AT_MS = [250, 950, 1_650];

export type LundiFrameState = {
  segment: LundiSegment;
  /** Milliseconds since the chapter started. */
  localMs: number;
  /** 0 → 1 while the chapter replaces the previous one (background cross-fade). */
  enter: number;
  /** 1 → 0 over the last moments of a chapter (never on the last one). */
  presence: number;
  runnerX: number;
  /** Post the runner stands on (its name is shown), -1 while it travels, on the hook and at the flag. */
  activePost: number;
  /** Posts already passed: every post before this index is behind the runner. */
  passedPosts: number;
  /** 0 → 1 once the runner has stopped: the name of the active post comes in. */
  postLabel: number;
  subtitle: string | null;
};

export const getLundiFrameState = (timeline: LundiTimeline, timeMs: number): LundiFrameState => {
  const time = Math.min(Math.max(0, timeMs), Math.max(0, timeline.totalMs - 1));
  const segment = timeline.segments.find((candidate) => time < candidate.endMs) ?? timeline.segments[timeline.segments.length - 1];
  const localMs = time - segment.startMs;
  const isLast = segment.index === timeline.segments.length - 1;
  const from = anchorX(timeline, segment.index - 1);
  const to = anchorX(timeline, segment.index);
  const travel = segment.index === 0 ? 1 : easeInOutCubic(localMs / RUNNER_TRAVEL_MS);
  const subtitle = timeline.subtitles.find((line) => time >= line.startMs && time < line.endMs)?.text ?? null;
  return {
    segment,
    localMs,
    enter: segment.index === 0 ? 1 : clamp01(localMs / ENTER_MS),
    presence: isLast ? 1 : clamp01((segment.endMs - time) / EXIT_MS),
    runnerX: from + (to - from) * travel,
    activePost: travel >= 1 && segment.index > 0 && !isLast ? segment.index - 1 : -1,
    passedPosts: Math.max(0, segment.index - 1),
    postLabel: easeOutCubic((localMs - RUNNER_TRAVEL_MS) / 220),
    subtitle,
  };
};

/**
 * Reveal of the n-th block of a chapter: 0 before it comes in, 1 once it is in place. Short
 * chapters compress the delays so the last block still gets its time on screen.
 */
export const getLundiReveal = (state: Pick<LundiFrameState, "localMs" | "segment">, block: number) => {
  const duration = state.segment.endMs - state.segment.startMs;
  const scale = Math.min(1, duration / 4_200);
  const at = (REVEAL_AT_MS[block] ?? REVEAL_AT_MS[REVEAL_AT_MS.length - 1]) * scale;
  return easeOutCubic((state.localMs - at) / 320);
};

/** Progress of the figure counted in the n-th block: it runs a little longer than the block's entrance. */
export const getLundiCount = (state: Pick<LundiFrameState, "localMs" | "segment">, block: number) => {
  const duration = state.segment.endMs - state.segment.startMs;
  const scale = Math.min(1, duration / 4_200);
  const at = (REVEAL_AT_MS[block] ?? REVEAL_AT_MS[REVEAL_AT_MS.length - 1]) * scale;
  return easeOutCubic((state.localMs - at) / 650);
};

/**
 * A label whose first number counts up with `progress` (0 → 1): « 1 200 », « 8 °C », « 10 h ».
 * A label without a number, or a negative figure, is returned as is.
 */
export const countUpLundiLabel = (label: string, progress: number) => {
  if (progress >= 1) return label;
  const match = /\d[\d \u00a0\u202f]*/.exec(label);
  if (!match || /[-−]\s?$/.test(label.slice(0, match.index))) return label;
  const figure = match[0].trimEnd();
  const target = Number(figure.replace(/[^\d]/g, ""));
  if (!Number.isFinite(target)) return label;
  // The running figure keeps the thousands separator of the label, so the text does not jump at the end.
  const separator = /[^\d]/.exec(figure)?.[0] ?? "";
  const shown = String(Math.round(target * clamp01(progress))).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return `${label.slice(0, match.index)}${shown}${label.slice(match.index + figure.length)}`;
};
