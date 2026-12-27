"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";

import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { RunnerIcon } from "./RunnerIcon";
import { ToolResultWaiting } from "./ToolResultWaiting";

/** Short pause before a result, long enough to see that the click launched a calculation. */
export const TOOL_CALCULATION_DELAY_MS = 800;

export const toolPrimaryLinkClassName =
  "inline-flex min-h-12 w-full items-center justify-center rounded-md bg-brand px-5 text-center text-sm font-semibold text-brand-foreground transition hover:bg-brand-light";
export const toolSecondaryLinkClassName =
  "inline-flex min-h-11 w-full items-center justify-center text-center text-sm font-semibold text-brand hover:underline";

/** Two cards of a public tool: the form, then the result, which stays hidden until the runner asks for it. */
export function ToolCalculator({
  isCalculating,
  submitLabel,
  waitingTitle,
  waitingDescription,
  result,
  onSubmit,
  children,
}: {
  isCalculating: boolean;
  submitLabel: string;
  waitingTitle: string;
  waitingDescription: string;
  /** Null while there is nothing to show. */
  result: ReactNode | null;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const resultRef = useRef<HTMLDivElement | null>(null);
  const hasResult = result !== null;

  useEffect(() => {
    if (hasResult) resultRef.current?.focus();
  }, [hasResult]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isCalculating) onSubmit();
  };

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_1fr]">
      <Card className="flex min-w-0 flex-col">
        <CardContent className="flex flex-1 flex-col pb-7 pt-7 max-sm:px-4">
          <form className="flex flex-1 flex-col justify-between gap-6" onSubmit={handleSubmit} noValidate>
            {children}
            <Button type="submit" disabled={isCalculating} aria-busy={isCalculating} className="h-12 w-full px-5">
              <span className={`inline-flex ${isCalculating ? "motion-safe:animate-bounce" : ""}`}>
                <RunnerIcon className="h-5 w-5" />
              </span>
              {isCalculating ? "Calcul en cours…" : submitLabel}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="flex min-w-0 flex-col border-brand-border bg-brand-surface/50">
        <CardContent className="flex min-h-72 flex-1 flex-col justify-center pb-7 pt-7 max-sm:px-4">
          {hasResult ? (
            <div
              ref={resultRef}
              tabIndex={-1}
              aria-live="polite"
              className="min-w-0 scroll-mt-6 space-y-5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {result}
            </div>
          ) : (
            <ToolResultWaiting
              isCalculating={isCalculating}
              eyebrow="À toi de jouer"
              title={waitingTitle}
              description={waitingDescription}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
