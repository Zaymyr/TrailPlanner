import { estimateNarrationMs, stripVoiceTags } from "../../app/admin/video-generator/route-story";
import { buildSubtitleGroups } from "../../app/admin/video-generator/subtitle-groups";
import { getFreshLundiClip, type LundiChapter, type LundiChapterId, type LundiSnapshot } from "./lundi-snapshot";

/**
 * Timeline of a « course du lundi » reel: every chapter lasts as long as its voice line (real clip
 * duration once the voice exists, an estimate before), never less than a floor. Everything the frame
 * shows is a pure function of the time, so the preview and the frame-by-frame export agree.
 */

// The terrain chapter says the most (words, difficulty, details): it gets the time to show them.
const CHAPTER_MIN_MS: Partial<Record<LundiChapterId, number>> = { hook: 3_000, terrain: 6_000, time: 4_500, finish: 3_200 };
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
/** Ease-out with a slight overshoot: a block that arrives, passes its place a little and settles. */
export const easeOutBack = (value: number) => {
  const t = clamp01(value) - 1;
  const overshoot = 1.4;
  return 1 + t * t * ((overshoot + 1) * t + overshoot);
};

/** Track geometry in frame units (540 wide): the start, one post per middle chapter, the flag. */
export const LUNDI_TRACK = { startX: 24, finishX: 500 } as const;

export const getLundiPostXs = (chapterCount: number) => {
  const posts = Math.max(0, chapterCount - 2);
  const step = (LUNDI_TRACK.finishX - LUNDI_TRACK.startX) / (posts + 1);
  return Array.from({ length: posts }, (_, index) => Math.round(LUNDI_TRACK.startX + step * (index + 1)));
};

/** Where the runner is when each chapter starts: the start, each post in turn, then the flag. */
const getAnchors = (chapterCount: number) => [LUNDI_TRACK.startX, ...getLundiPostXs(chapterCount), LUNDI_TRACK.finishX];

/** A chapter pans in over the end of the previous one for this long. */
export const LUNDI_TRANSITION_MS = 560;
const POST_LABEL_IN_MS = 300;
const POST_LABEL_OUT_MS = 220;
/** When each of the (at most three) blocks of a chapter comes in, after the chapter starts. */
const REVEAL_AT_MS = [300, 780, 1_260];

export type LundiFrameState = {
  segment: LundiSegment;
  /** The chapter this one pans in over; null on the first chapter. */
  previous: LundiSegment | null;
  /** Time in the whole reel: what never stops moving (the scenery, the runner) reads it. */
  timeMs: number;
  /** Milliseconds since the chapter started. */
  localMs: number;
  /** 0 → 1 over the chapter, linear. */
  progress: number;
  /** 0 → 1 while the chapter pans in (1 at once on the first chapter). */
  transition: number;
  /** The runner never stops: it leaves a post when its chapter starts and reaches the next one when it ends. */
  runnerX: number;
  /** Post the runner has just left (its name is shown), -1 on the hook and at the flag. */
  activePost: number;
  /** The end of the track that is named instead of a post: the start during the hook, the finish on the end card. */
  edge: "start" | "finish" | null;
  /** Posts behind the runner. */
  passedPosts: number;
  /** 0 → 1 → 0: the name of the active post (or of the edge), in at the start of its chapter and out at the end. */
  postLabel: number;
  subtitle: string | null;
};

export const getLundiFrameState = (timeline: LundiTimeline, timeMs: number): LundiFrameState => {
  const time = Math.min(Math.max(0, timeMs), Math.max(0, timeline.totalMs - 1));
  const segment = timeline.segments.find((candidate) => time < candidate.endMs) ?? timeline.segments[timeline.segments.length - 1];
  const localMs = time - segment.startMs;
  const duration = Math.max(1, segment.endMs - segment.startMs);
  const progress = clamp01(localMs / duration);
  const isLast = segment.index === timeline.segments.length - 1;
  const anchors = getAnchors(timeline.segments.length);
  const from = anchors[segment.index];
  const runnerX = isLast ? from : from + (anchors[segment.index + 1] - from) * progress;
  const posts = anchors.slice(1, -1);
  const hasPost = segment.index > 0 && !isLast;
  return {
    segment,
    previous: segment.index > 0 ? timeline.segments[segment.index - 1] : null,
    timeMs: time,
    localMs,
    progress,
    transition: segment.index === 0 ? 1 : easeInOutCubic(localMs / LUNDI_TRANSITION_MS),
    runnerX,
    activePost: hasPost ? segment.index - 1 : -1,
    edge: segment.index === 0 ? "start" : isLast ? "finish" : null,
    passedPosts: posts.filter((x) => x < runnerX - 0.5).length,
    // The start is named from the very first frame; the finish stays named until the end.
    postLabel: (segment.index === 0 ? 1 : easeOutCubic(localMs / POST_LABEL_IN_MS)) * (isLast ? 1 : clamp01((segment.endMs - time) / POST_LABEL_OUT_MS)),
    subtitle: timeline.subtitles.find((line) => time >= line.startMs && time < line.endMs)?.text ?? null,
  };
};

/** The chapter as it stands on its last frame: what the next chapter pans away. */
export const getLundiSettledState = (timeline: LundiTimeline, segment: LundiSegment) => getLundiFrameState(timeline, segment.endMs - 1);

const revealAt = (state: Pick<LundiFrameState, "segment">, block: number) => {
  const duration = state.segment.endMs - state.segment.startMs;
  // Short chapters compress the delays so the last block still gets its time on screen.
  return (REVEAL_AT_MS[block] ?? REVEAL_AT_MS[REVEAL_AT_MS.length - 1]) * Math.min(1, duration / 3_600);
};

/**
 * Reveal of the n-th block of a chapter: 0 before it comes in, 1 once it is in place (linear, the
 * frame eases it). `delayMs` staggers the pieces of one block (the words of a title).
 */
export const getLundiReveal = (state: Pick<LundiFrameState, "localMs" | "segment">, block: number, delayMs = 0) =>
  clamp01((state.localMs - revealAt(state, block) - delayMs) / 420);

/**
 * Reveal of a piece placed at a share of the chapter (0 → 1) instead of in the opening seconds:
 * a long chapter spreads its details over its whole length.
 */
export const getLundiRevealAt = (state: Pick<LundiFrameState, "localMs" | "segment">, share: number) =>
  clamp01((state.localMs - share * (state.segment.endMs - state.segment.startMs)) / 420);

/** Progress of the figure counted in the n-th block: it runs longer than the block's entrance. */
export const getLundiCount = (state: Pick<LundiFrameState, "localMs" | "segment">, block: number) =>
  easeOutCubic((state.localMs - revealAt(state, block)) / 900);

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
