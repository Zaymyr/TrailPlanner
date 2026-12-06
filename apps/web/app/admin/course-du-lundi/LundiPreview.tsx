"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "../../../components/ui/button";
import { LUNDI_CHAPTER_NAMES, LUNDI_FRAME_SIZE, type LundiSnapshot } from "../../../lib/lundi-reel/lundi-snapshot";
import { buildLundiTimeline, getLundiVoiceCues } from "../../../lib/lundi-reel/lundi-timeline";
import { createNarrationPlayer, type NarrationPlayer } from "../video-generator/narration-player";
import { getLundiNarrationClips, LundiReelStage, type LundiReelStageHandle } from "./LundiReelStage";

const SCALE = 0.6;

const formatSeconds = (ms: number) => `${(ms / 1_000).toFixed(1).replace(".", ",")} s`;

/**
 * Preview of the reel in the studio: the very frame the render captures, scaled down, played in
 * real time with the voice clips at their cues. Seeking or editing a text redraws it at once.
 */
export function LundiPreview({ snapshot }: { snapshot: LundiSnapshot }) {
  const stageRef = useRef<LundiReelStageHandle | null>(null);
  const playerRef = useRef<NarrationPlayer | null>(null);
  const frameRef = useRef<number | null>(null);
  const [timeMs, setTimeMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timeline = useMemo(() => buildLundiTimeline(snapshot), [snapshot]);
  const clips = useMemo(() => getLundiNarrationClips(snapshot), [snapshot]);

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    playerRef.current?.stop();
    setPlaying(false);
  }, []);

  useEffect(() => {
    const player = createNarrationPlayer();
    playerRef.current = player;
    return () => {
      player.destroy();
      playerRef.current = null;
    };
  }, []);

  // A new composition (text, clips, chapters) stops the playback and redraws the current moment.
  useEffect(() => {
    stop();
    void playerRef.current?.load(clips);
  }, [clips, stop]);
  useEffect(() => {
    stageRef.current?.renderAt(Math.min(timeMs, Math.max(0, timeline.totalMs - 1)));
    // Only the composition: the playback loop and the slider draw their own frames.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline]);
  useEffect(() => stop, [stop]);

  const play = () => {
    const from = timeMs >= timeline.totalMs - 50 ? 0 : timeMs;
    const startedAt = performance.now() - from;
    playerRef.current?.play(getLundiVoiceCues(timeline), from);
    setPlaying(true);
    const tick = () => {
      const now = performance.now() - startedAt;
      if (now >= timeline.totalMs) {
        stageRef.current?.renderAt(timeline.totalMs - 1);
        setTimeMs(timeline.totalMs);
        stop();
        return;
      }
      stageRef.current?.renderAt(now);
      setTimeMs(now);
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  const seek = (value: number) => {
    stop();
    setTimeMs(value);
    stageRef.current?.renderAt(value);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="overflow-hidden rounded-xl border border-border shadow-sm" style={{ width: LUNDI_FRAME_SIZE.width * SCALE, height: LUNDI_FRAME_SIZE.height * SCALE }}>
        <div style={{ width: LUNDI_FRAME_SIZE.width, height: LUNDI_FRAME_SIZE.height, transform: `scale(${SCALE})`, transformOrigin: "top left" }}>
          <LundiReelStage ref={stageRef} snapshot={snapshot} timeline={timeline} />
        </div>
      </div>
      <div className="flex w-full items-center gap-3" style={{ maxWidth: LUNDI_FRAME_SIZE.width * SCALE }}>
        <Button type="button" variant="outline" onClick={playing ? stop : play} className="min-w-[5.5rem]">{playing ? "Pause" : "Lire"}</Button>
        <input
          type="range"
          min={0}
          max={Math.max(1, timeline.totalMs - 1)}
          value={Math.min(timeMs, timeline.totalMs - 1)}
          onChange={(event) => seek(Number(event.target.value))}
          aria-label="Position dans le reel"
          className="min-w-0 flex-1"
        />
        <span className="w-24 text-right text-xs tabular-nums text-muted-foreground">{formatSeconds(timeMs)} / {formatSeconds(timeline.totalMs)}</span>
      </div>
      <ol className="flex w-full flex-wrap gap-1.5" style={{ maxWidth: LUNDI_FRAME_SIZE.width * SCALE }}>
        {timeline.segments.map((segment) => (
          <li key={segment.id}>
            <button type="button" onClick={() => seek(segment.startMs + 1_800)} className="rounded-full border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted">
              {LUNDI_CHAPTER_NAMES[segment.id]} · {formatSeconds(segment.endMs - segment.startMs)}{segment.voiced ? "" : " (estimé)"}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
