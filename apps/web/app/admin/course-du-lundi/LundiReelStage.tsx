"use client";

import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { LUNDI_FPS, LUNDI_VIDEO_SIZE, type LundiSnapshot } from "../../../lib/lundi-reel/lundi-snapshot";
import { buildLundiTimeline, getLundiVoiceCues, type LundiTimeline } from "../../../lib/lundi-reel/lundi-timeline";
import type { NarrationClip } from "../video-generator/narration-player";
import { exportVideo, type ExportProgress } from "../video-generator/video-export";
import { LundiReelFrame } from "./LundiReelFrame";
import { lundiFontClassName } from "./lundi-fonts";

export type LundiReelStageHandle = {
  /** Draws the reel at a time, committed to the DOM before the call returns (safe to capture). */
  renderAt: (timeMs: number) => void;
  element: () => HTMLElement | null;
};

/** The voice clips of the chapters, in the shape the shared soundtrack mixer and player take. */
export const getLundiNarrationClips = (snapshot: LundiSnapshot): NarrationClip[] =>
  snapshot.voiceClips.map((clip) => ({
    beatId: clip.id,
    text: clip.text,
    audioBase64: clip.audioBase64,
    durationMs: clip.durationMs,
    ...(clip.characterEndMs ? { characterEndMs: clip.characterEndMs } : {}),
    ...(clip.characterStartMs ? { characterStartMs: clip.characterStartMs } : {}),
  }));

/**
 * The reel frame with its own clock: the preview player and the exporter both drive it through
 * `renderAt`. Laid out at 540 x 960; the caller scales it down for a preview.
 */
export const LundiReelStage = forwardRef<LundiReelStageHandle, { snapshot: LundiSnapshot; timeline?: LundiTimeline; subtitles?: boolean }>(
  function LundiReelStage({ snapshot, timeline, subtitles }, ref) {
    const [timeMs, setTimeMs] = useState(0);
    const frameRef = useRef<HTMLDivElement | null>(null);
    const resolved = useMemo(() => timeline ?? buildLundiTimeline(snapshot), [snapshot, timeline]);
    useImperativeHandle(ref, () => ({
      renderAt: (value) => flushSync(() => setTimeMs(value)),
      element: () => frameRef.current,
    }), []);
    return <LundiReelFrame ref={frameRef} snapshot={snapshot} timeline={resolved} timeMs={timeMs} fontClassName={lundiFontClassName} subtitles={subtitles} />;
  },
);

/**
 * Frame-by-frame MP4 of the reel through the 3D reels' exporter (same H.264 and AAC settings, same
 * loudness master): the frame is the whole picture, there is no map canvas under it.
 */
export const exportLundiReel = ({ snapshot, stage, onProgress, signal }: {
  snapshot: LundiSnapshot;
  stage: LundiReelStageHandle;
  onProgress: (progress: ExportProgress) => void;
  signal: AbortSignal;
}) => {
  const timeline = buildLundiTimeline(snapshot);
  const element = stage.element();
  if (!element) throw new Error("Le cadre du reel n’est pas prêt.");
  return exportVideo({
    ...LUNDI_VIDEO_SIZE,
    fps: LUNDI_FPS,
    totalMs: timeline.totalMs,
    driver: {
      renderFrame: async (timeMs) => stage.renderAt(timeMs),
      frameElement: () => element,
    },
    narration: { clips: getLundiNarrationClips(snapshot), cues: getLundiVoiceCues(timeline) },
    music: null,
    onProgress,
    signal,
  });
};
