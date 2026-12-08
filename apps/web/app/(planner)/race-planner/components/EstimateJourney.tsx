"use client";

import React from "react";

export type EstimateJourneyStep = 1 | 2 | 3 | 4;

export const ESTIMATE_JOURNEY_STEPS: ReadonlyArray<{ step: EstimateJourneyStep; label: string; hint: string }> = [
  { step: 1, label: "Ta course", hint: "Choisis ta course" },
  { step: 2, label: "Ton allure", hint: "Indique ton allure sur le plat" },
  { step: 3, label: "Ton temps", hint: "Découvre ton temps et tes passages" },
  { step: 4, label: "Ton plan", hint: "Prépare ce que tu manges et bois" },
];

/**
 * The common thread of the account-free estimate: four posts on a trail (course → allure → temps → plan),
 * the progress fill and a pulse on the current post. Completed posts are buttons when `onStepClick` is
 * given, so the runner can go back one step without losing the race.
 */
export function EstimateJourney({
  current,
  onStepClick,
  className = "",
}: {
  current: EstimateJourneyStep;
  onStepClick?: (step: EstimateJourneyStep) => void;
  className?: string;
}) {
  const currentStep = ESTIMATE_JOURNEY_STEPS[current - 1];
  const progress = ((current - 1) / (ESTIMATE_JOURNEY_STEPS.length - 1)) * 100;

  return (
    <nav aria-label="Étapes de ton estimation" className={`mx-auto w-full max-w-xl ${className}`}>
      <p className="mb-3 flex items-baseline justify-between gap-3 text-sm">
        <span className="shrink-0 whitespace-nowrap font-semibold text-brand">
          Étape {current} sur {ESTIMATE_JOURNEY_STEPS.length}
        </span>
        <span className="hidden truncate text-muted-foreground sm:inline">{currentStep.hint}</span>
      </p>
      <div className="relative px-4">
        {/* Rail and its progress fill, drawn between the first and last post centres. */}
        <span aria-hidden="true" className="absolute left-4 right-4 top-4 h-0.5 -translate-y-1/2 rounded-full bg-brand-border" />
        <span
          aria-hidden="true"
          className="absolute left-4 top-4 h-0.5 -translate-y-1/2 rounded-full bg-brand transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `calc((100% - 2rem) * ${progress / 100})` }}
        />
        <ol className="relative flex items-start justify-between">
          {ESTIMATE_JOURNEY_STEPS.map(({ step, label }) => {
            const isDone = step < current;
            const isCurrent = step === current;
            const canClick = isDone && Boolean(onStepClick);
            const marker = (
              <span
                key={`${step}-${isDone ? "done" : isCurrent ? "current" : "todo"}`}
                className={`relative z-[1] flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold tabular-nums transition-colors duration-300 ${
                  isDone
                    ? "journey-pop border-brand bg-brand text-brand-foreground"
                    : isCurrent
                      ? "journey-pulse border-brand bg-card text-brand"
                      : "border-brand-border bg-card text-muted-foreground"
                }`}
              >
                {isDone ? (
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                ) : (
                  step
                )}
              </span>
            );
            const text = (
              <span
                className={`mt-1.5 block w-20 shrink-0 text-center text-xs font-semibold leading-tight ${
                  isCurrent ? "text-foreground" : isDone ? "text-brand" : "text-muted-foreground"
                }`}
              >
                {label}
              </span>
            );
            return (
              <li key={step} className="flex w-8 flex-col items-center" aria-current={isCurrent ? "step" : undefined}>
                {canClick ? (
                  <button
                    type="button"
                    onClick={() => onStepClick?.(step)}
                    className="group flex flex-col items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    aria-label={`Revenir à l’étape ${step} : ${label}`}
                  >
                    <span className="transition-transform group-hover:scale-110">{marker}</span>
                    {text}
                  </button>
                ) : (
                  <>
                    {marker}
                    {text}
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
