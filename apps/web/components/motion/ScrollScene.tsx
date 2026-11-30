"use client";

import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import "./motion.css";
import { isAtHashTarget, prefersReducedMotion, registerScene, scrollToHashTarget, type SceneRange } from "./scroll-engine";

type ScrollSceneProps = {
  as?: "div" | "section";
  /** "pin": progress of a sticky child across a tall scene. "view": progress while the scene crosses the viewport. */
  range?: SceneRange;
  /** Called on every progress change (0 to 1), for what CSS `calc(var(--p))` cannot express. */
  onProgress?: (progress: number, element: HTMLElement) => void;
  className?: string;
  style?: CSSProperties;
  id?: string;
  "aria-labelledby"?: string;
  children: ReactNode;
};

/**
 * Exposes the scroll progress of its element as the CSS variable `--p`. The scene only goes "live"
 * (`data-live="true"`) after mount and when motion is allowed, so the server HTML and reduced-motion
 * visitors keep a plain static layout. A pinned scene whose content is taller than the viewport also
 * stays static: its `.pm-pin-inner` child must hold one `min-h-full` wrapper so that overflow is measurable.
 */
export function ScrollScene({ as = "div", range = "pin", onProgress, children, ...rest }: ScrollSceneProps) {
  const ref = useRef<HTMLElement>(null);
  const onProgressRef = useRef(onProgress);
  const restoreHashRef = useRef(false);
  const [live, setLive] = useState(false);
  onProgressRef.current = onProgress;

  useEffect(() => {
    if (prefersReducedMotion()) return;
    // Read before the scene grows: was the visitor resting on a deep-link target below it?
    restoreHashRef.current = range === "pin" && ref.current !== null && isAtHashTarget(ref.current);
    setLive(true);
  }, [range]);

  useEffect(() => {
    const element = ref.current;
    if (!live || !element) return undefined;
    // A pinned scene clips what does not fit in one viewport, with no way to scroll to it:
    // on a screen too short for its content it falls back to the static layout instead.
    const pinned = range === "pin" ? element.querySelector<HTMLElement>(":scope > .pm-pin-inner") : null;
    const overflows = () => pinned !== null && pinned.scrollHeight > pinned.clientHeight + 1;
    if (overflows()) {
      setLive(false);
      return undefined;
    }
    if (restoreHashRef.current) {
      restoreHashRef.current = false;
      scrollToHashTarget();
    }
    const unpinIfTooShort = () => {
      if (overflows()) setLive(false);
    };
    window.addEventListener("resize", unpinIfTooShort);
    const unregister = registerScene(element, range, (progress, target) => onProgressRef.current?.(progress, target));
    return () => {
      window.removeEventListener("resize", unpinIfTooShort);
      unregister();
    };
  }, [live, range]);

  return createElement(as, { ref, "data-live": live ? "true" : undefined, ...rest }, children);
}
