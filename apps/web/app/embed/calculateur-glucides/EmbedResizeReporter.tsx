"use client";

import { useEffect } from "react";

import { CARB_CALCULATOR_RESIZE_MESSAGE } from "../../../lib/carb-calculator-embed";

/** Reports the framed page height to the host-page script so the iframe never scrolls. */
export function EmbedResizeReporter() {
  useEffect(() => {
    if (window.parent === window) return;

    const content = document.querySelector("main");
    if (!content) return;

    // The document is at least as tall as the iframe, so measure the content itself.
    const report = () => {
      const height = Math.ceil(content.getBoundingClientRect().bottom + window.scrollY);
      window.parent.postMessage({ type: CARB_CALCULATOR_RESIZE_MESSAGE, height }, "*");
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return null;
}
