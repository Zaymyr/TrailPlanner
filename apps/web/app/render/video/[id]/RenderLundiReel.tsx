"use client";

import React, { useEffect, useRef } from "react";

import { exportLundiReel, LundiReelStage, type LundiReelStageHandle } from "../../../admin/course-du-lundi/LundiReelStage";
import { waitForLundiAssets } from "../../../admin/course-du-lundi/lundi-fonts";
import type { LundiSnapshot } from "../../../../lib/lundi-reel/lundi-snapshot";

type RenderLundiReelProps = {
  snapshot: LundiSnapshot;
  onProgress: (ratio: number) => void;
  onComplete: (video: Blob) => void;
  onError: (message: string) => void;
};

/**
 * Background render of a « course du lundi » reel: the same page, token and report protocol as the
 * 3D reels, but the picture is the DOM frame alone (no map). It waits for the fonts, exports frame
 * by frame and hands the MP4 back to the page, which uploads it.
 */
export default function RenderLundiReel({ snapshot, onProgress, onComplete, onError }: RenderLundiReelProps) {
  const stageRef = useRef<LundiReelStageHandle | null>(null);
  const callbacks = useRef({ onProgress, onComplete, onError });
  callbacks.current = { onProgress, onComplete, onError };

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      await waitForLundiAssets();
      const stage = stageRef.current;
      if (!stage) throw new Error("Le cadre du reel n’est pas prêt.");
      const video = await exportLundiReel({
        snapshot,
        stage,
        signal: controller.signal,
        onProgress: (progress) => callbacks.current.onProgress(progress.totalFrames ? progress.frame / progress.totalFrames : 0),
      });
      callbacks.current.onComplete(video);
    })().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      callbacks.current.onError(error instanceof Error ? error.message : "Rendu du reel impossible.");
    });
    return () => controller.abort();
  }, [snapshot]);

  return (
    <div style={{ position: "fixed", left: 0, top: 0 }}>
      <LundiReelStage ref={stageRef} snapshot={snapshot} />
    </div>
  );
}
