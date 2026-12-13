"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "../../../components/utils";
import type { ProductSettingsTranslations } from "../../../locales/types";

type SelectionBarProps = {
  count: number;
  copy: ProductSettingsTranslations["selectionBar"];
  /** Shown above the bar (the brand promo proposal after a selection). */
  notice?: ReactNode;
};

/** Floating bottom bar: how many products feed the race planner, and the way back to it. Slides in from N > 0. */
export function SelectionBar({ count, copy, notice }: SelectionBarProps) {
  const visible = count > 0;
  const barRef = useRef<HTMLDivElement>(null);
  const label = (count === 1 ? copy.countOne : copy.countOther).replace("{count}", String(count));

  // React 18 has no `inert` prop: set the attribute so the hidden bar's link leaves the tab order.
  useEffect(() => {
    barRef.current?.toggleAttribute("inert", !visible);
  }, [visible]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
      {notice ? <div className="pointer-events-auto journey-step-in w-full max-w-2xl shadow-xl">{notice}</div> : null}
      <div
        role="region"
        aria-label={copy.label}
        aria-hidden={!visible}
        ref={barRef}
        className={cn(
          "flex w-full max-w-2xl items-center gap-3 rounded-2xl border border-white/10 bg-foreground/95 py-2 pl-4 pr-2 text-background shadow-2xl backdrop-blur-md",
          "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          visible ? "pointer-events-auto translate-y-0 opacity-100" : "translate-y-[calc(100%+1.5rem)] opacity-0"
        )}
      >
        <span aria-hidden="true" className="hidden h-8 min-w-8 items-center sm:inline-flex justify-center rounded-full bg-brand px-2 text-sm font-bold tabular-nums text-brand-foreground">
          {count}
        </span>
        <p aria-live="polite" className="min-w-0 flex-1 text-[13px] font-semibold leading-tight sm:text-sm">
          {label}
        </p>
        <Link
          href="/race-planner"
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-foreground"
        >
          {copy.cta}
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
