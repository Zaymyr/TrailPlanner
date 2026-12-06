import type { ReactNode } from "react";

import { PublicRaceShare } from "./PublicRaceShare";
import { RaceFunnelTracker, type RaceFunnelContext } from "./RaceFunnelTracker";

export type PublicHeroMetric = { label: string; value: string };

/** Phone row width: 3 per row for 3 or 5+ metrics, 2 per row for 2 or 4. */
const mobileMetricBasis = (count: number) => (count >= 5 || count === 3 ? "basis-[30%]" : count === 1 ? "basis-full" : "basis-[45%]");

/**
 * App-style hero shared by public course and event pages: blurred, veiled
 * backdrop of the event image carrying the identity (title and metadata stay on
 * the veil) next to or below the whole image shown contained, a metric strip, then page actions. On phones the strip wraps
 * into rows (3 + 2 for five metrics, 2 + 2 for four) so no label is cut at the
 * screen edge; from `sm` it is a single scrollable row.
 */
export function PublicHeroShell({
  imageUrl,
  eyebrow,
  title,
  meta,
  share,
  metrics,
  funnel,
  actions,
  children,
}: {
  /** Top-row actions on the veil, opposite the share button (Livret emergency call, organizer links). */
  actions?: ReactNode;
  imageUrl: string | null;
  eyebrow: string | null;
  title: string;
  meta: ReactNode;
  share: { title: string; url: string };
  metrics: PublicHeroMetric[];
  /** Race funnel analytics context; omitted pages fall back to the pathname. */
  funnel?: RaceFunnelContext;
  children?: ReactNode;
}) {
  const hasImage = Boolean(imageUrl && /^https?:\/\//i.test(imageUrl));

  return (
    <header className="-mx-4 overflow-hidden bg-card shadow-sm sm:mx-0 sm:rounded-2xl sm:border sm:border-border">
      <RaceFunnelTracker context={funnel} />
      <div className="relative isolate overflow-hidden">
        {hasImage ? (
          <img
            src={imageUrl as string}
            alt=""
            loading="eager"
            fetchPriority="high"
            className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover blur-2xl"
            aria-hidden="true"
          />
        ) : null}
        <div
          className={`absolute inset-0 -z-10 ${hasImage ? "bg-[#1F3810]/80" : "bg-brand"}`}
          aria-hidden="true"
        />
        <div
          className={`flex flex-col gap-4 px-4 pb-4 text-white sm:px-8 sm:pb-6 ${actions ? "pt-14" : "pt-10"} ${hasImage ? "sm:flex-row sm:items-center sm:justify-between sm:gap-8" : "min-h-[13rem] justify-end sm:min-h-[17rem]"}`}
        >
          {actions ? <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-2 sm:left-6">{actions}</div> : null}
          <div className="absolute right-3 top-3 z-10">
            <PublicRaceShare title={share.title} url={share.url} variant="icon" />
          </div>
          <div className="flex min-w-0 flex-col justify-end gap-2">
            {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/80">{eyebrow}</p> : null}
            <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight sm:text-5xl">{title}</h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/90 sm:text-base">{meta}</div>
          </div>
          {hasImage ? (
            // Light plate: organizer logos are often dark artwork on a transparent background.
            <div className="shrink-0 rounded-xl bg-white/95 p-2 sm:w-80">
              <img
                src={imageUrl as string}
                alt=""
                loading="eager"
                className="h-40 w-full object-contain sm:h-56"
              />
            </div>
          ) : null}
        </div>
      </div>

      {metrics.length ? (
        <dl className="flex flex-wrap gap-px border-b border-border bg-border sm:snap-x sm:flex-nowrap sm:overflow-x-auto [scrollbar-width:none]">
          {metrics.map((metric) => (
            <div key={metric.label} className={`min-w-0 grow ${mobileMetricBasis(metrics.length)} bg-card px-2 py-2.5 text-center sm:shrink-0 sm:basis-[5.5rem] sm:snap-start sm:px-3`}>
              <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{metric.label}</dt>
              <dd className="mt-0.5 whitespace-nowrap text-base font-bold tabular-nums text-foreground sm:text-lg">{metric.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {children ? <div className="space-y-3 p-4 sm:p-6">{children}</div> : null}
    </header>
  );
}
