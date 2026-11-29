"use client";

import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import "./motion.css";
import { isInViewport, observeEnter, prefersReducedMotion } from "./scroll-engine";

type RevealProps = {
  as?: "div" | "section" | "article" | "li" | "ul" | "ol" | "p" | "figure" | "span" | "h2" | "h3";
  /** Direction the content comes from. "draw" only drives `.pm-wipe-x` lines inside. */
  variant?: "up" | "left" | "right" | "scale" | "draw";
  /** Delay in milliseconds, to stagger siblings. */
  delay?: number;
  className?: string;
  style?: CSSProperties;
  id?: string;
  "aria-labelledby"?: string;
  "aria-label"?: string;
  children?: ReactNode;
};

/**
 * Reveals its content when it scrolls into view. Server HTML is fully visible; the element is only
 * hidden after mount, and never when it already shows in the viewport or when motion is reduced.
 */
export function Reveal({ as = "div", variant = "up", delay = 0, style, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "pending" | "in">("idle");

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion() || isInViewport(element)) return undefined;
    setState("pending");
    return observeEnter(element, () => setState("in"));
  }, []);

  return createElement(
    as,
    {
      ref,
      "data-reveal": variant,
      "data-state": state,
      style: delay > 0 ? { ...style, transitionDelay: `${delay}ms` } : style,
      ...rest,
    },
    children,
  );
}
