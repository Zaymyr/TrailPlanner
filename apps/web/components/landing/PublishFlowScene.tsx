"use client";

import Image from "next/image";
import type { CSSProperties } from "react";

import { ScrollScene } from "../motion/ScrollScene";
import type { HomeLandingCopy } from "./home-copy";
import { SupporterPreviewCard } from "./SupporterPreviewCard";
import { Kicker } from "./TrailMarks";

type PublishFlowSceneProps = {
  flow: HomeLandingCopy["flow"];
};

/** Progress at which each of the three captions switches on (matches --a, --b, --c in motion.css). */
const STEP_THRESHOLDS = [0.04, 0.34, 0.6];

const markSteps = (progress: number, scene: HTMLElement) => {
  const current = STEP_THRESHOLDS.reduce((found, threshold, index) => (progress >= threshold ? index : found), 0);
  scene.querySelectorAll<HTMLElement>("[data-flow-step]").forEach((step, index) => {
    step.dataset.on = String(progress >= STEP_THRESHOLDS[index]);
    step.dataset.current = String(index === current);
  });
};

/**
 * Pinned scene of the home page: the organizer's information is ticked off, travels along the
 * trail and lights up the two booklets. Without JS or with reduced motion it is a plain static
 * diagram with every caption visible.
 */
export function PublishFlowScene({ flow }: PublishFlowSceneProps) {
  return (
    <ScrollScene
      as="section"
      className="pm-pin pm-flow"
      style={{ "--pin-h": "300svh" } as CSSProperties}
      onProgress={markSteps}
      aria-labelledby="flow-title"
    >
      <div className="pm-pin-inner">
        <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center gap-3 pb-16 sm:gap-8 sm:pb-0">
          <div className="space-y-2 sm:space-y-3">
            <Kicker className="hidden sm:flex">{flow.kicker}</Kicker>
            <h2 id="flow-title" className="text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
              {flow.title}
            </h2>
            <ol className="pm-flow-steps grid gap-x-8 gap-y-1 pt-1 text-sm leading-6 text-foreground sm:text-base lg:grid-cols-3">
              {flow.steps.map((step, index) => (
                <li key={step} data-flow-step className="pm-flow-step flex gap-2.5">
                  <span className="font-mono font-semibold text-brand">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="grid items-center gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(90px,0.4fr)_minmax(0,1.2fr)] lg:gap-0">
            <div className="rounded-3xl border border-border bg-card p-4 shadow-[0_18px_45px_rgba(45,80,22,0.08)] sm:p-6">
              <p className="text-sm font-semibold text-muted-foreground">{flow.sourceTitle}</p>
              <ul className="mt-3 grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-1" style={{ "--count": flow.sourceItems.length } as CSSProperties}>
                {flow.sourceItems.map((item, index) => (
                  <li
                    key={item}
                    className="pm-flow-item flex items-center gap-2 rounded-xl border border-border bg-background/60 px-2.5 py-1.5 text-xs font-medium text-foreground sm:px-3 sm:py-2 sm:text-sm"
                    style={{ "--i": index } as CSSProperties}
                  >
                    <span className="pm-flow-check flex h-4 w-4 flex-none items-center justify-center rounded-full bg-brand text-brand-foreground sm:h-5 sm:w-5">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true" className="h-2.5 w-2.5 sm:h-3 sm:w-3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m5 12 4 4L19 6" />
                      </svg>
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <svg viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true" focusable="false" className="pm-flow-lines-x hidden h-full min-h-[260px] w-full lg:block">
              <g fill="none" stroke="hsl(var(--brand))" strokeWidth={2.5} strokeLinecap="round">
                <path d="M0 150 C55 150 45 75 100 75" vectorEffect="non-scaling-stroke" />
                <path d="M0 150 C55 150 45 225 100 225" vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
            <svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true" focusable="false" className="pm-flow-lines-y h-7 w-full lg:hidden">
              <g fill="none" stroke="hsl(var(--brand))" strokeWidth={2.5} strokeLinecap="round">
                <path d="M150 0 C150 26 75 14 75 40" vectorEffect="non-scaling-stroke" />
                <path d="M150 0 C150 26 225 14 225 40" vectorEffect="non-scaling-stroke" />
              </g>
            </svg>

            <div className="grid grid-cols-2 items-start gap-3 lg:grid-cols-1 lg:gap-5">
              <div
                className="pm-flow-target flex flex-col gap-3 rounded-3xl border border-border bg-card p-3 shadow-[0_18px_45px_rgba(45,80,22,0.08)] lg:flex-row lg:items-center lg:gap-6 lg:p-5"
                style={{ "--i": 0 } as CSSProperties}
              >
                <div className="relative mx-auto aspect-[9/13] h-[16svh] flex-none overflow-hidden rounded-xl border-4 border-foreground bg-background lg:mx-0 lg:h-[min(22svh,200px)]">
                  <Image
                    src="/landing/organisateurs/tst-course-ravitos.jpeg"
                    alt={flow.runnerTarget.imageAlt}
                    fill
                    sizes="180px"
                    className="object-cover object-top"
                  />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-foreground sm:text-xl lg:text-2xl">{flow.runnerTarget.name}</h3>
                  <p className="mt-1 text-xs font-semibold leading-5 text-brand sm:text-sm">{flow.runnerTarget.access}</p>
                </div>
              </div>
              <div
                className="pm-flow-target flex flex-col gap-3 rounded-3xl bg-brand p-3 text-brand-foreground shadow-[0_18px_45px_rgba(45,80,22,0.18)] lg:flex-row lg:items-center lg:gap-6 lg:p-5"
                style={{ "--i": 1 } as CSSProperties}
              >
                <div className="mx-auto h-[16svh] w-full max-w-[190px] flex-none overflow-hidden rounded-2xl lg:mx-0 lg:h-auto lg:w-[180px]">
                  <SupporterPreviewCard className="shadow-none" />
                </div>
                <div>
                  <h3 className="text-base font-semibold sm:text-xl lg:text-2xl">{flow.supporterTarget.name}</h3>
                  <p className="mt-1 text-xs font-semibold leading-5 text-pace-accent-olive sm:text-sm">{flow.supporterTarget.access}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ScrollScene>
  );
}
