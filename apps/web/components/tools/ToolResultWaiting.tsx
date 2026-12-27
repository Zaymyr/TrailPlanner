import { RunnerIcon } from "./RunnerIcon";

/** Result card of a calculator before the first click and while it computes. */
export function ToolResultWaiting({
  isCalculating,
  eyebrow,
  title,
  description,
}: {
  isCalculating: boolean;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-3 text-center" role="status" aria-live="polite">
      {isCalculating ? (
        <>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <RunnerIcon className="h-8 w-8 motion-safe:animate-pulse" />
          </div>
          <p className="font-semibold text-foreground">Le petit traileur fait les calculs…</p>
          <p className="text-sm text-muted-foreground">Encore quelques foulées.</p>
        </>
      ) : (
        <>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand">{eyebrow}</p>
          <p className="text-lg font-semibold text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </>
      )}
    </div>
  );
}
