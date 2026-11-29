"use client";

import { useEffect, useRef, useState } from "react";

import { isInViewport, observeEnter, prefersReducedMotion } from "./scroll-engine";

type CountUpProps = {
  value: number;
  format?: (value: number) => string;
  durationMs?: number;
  className?: string;
};

const defaultFormat = (value: number) => String(value);

/**
 * Counts up to `value` when scrolled into view. The server renders the real value, assistive
 * technology always reads the real value, and the count only runs for numbers below the fold.
 */
export function CountUp({ value, format = defaultFormat, durationMs = 1400, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion() || isInViewport(element)) {
      setShown(value);
      return undefined;
    }
    setShown(0);
    let frame = 0;
    const stopObserving = observeEnter(element, () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        setShown(Math.round(value * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    return () => {
      stopObserving();
      cancelAnimationFrame(frame);
    };
  }, [value, durationMs]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true" className="tabular-nums">{format(shown)}</span>
    </span>
  );
}
