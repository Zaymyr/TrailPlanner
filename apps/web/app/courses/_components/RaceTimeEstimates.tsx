import type { Route } from "next";
import Link from "next/link";

import { getKmEffort } from "../../../lib/km-effort";
import type { PublicRaceDetail } from "../../../lib/public-race-detail";
import { CUTOFF_CALCULATOR_PATH, KM_EFFORT_CALCULATOR_PATH } from "../../../lib/public-tools";
import { DisclosureChevron } from "../../../components/ui/accordion";
import { ToolCourseLink } from "../../../components/tools/ToolCourseLink";
import { formatDurationHm, formatPaceMinPerKm } from "../../(planner)/race-planner/utils/quick-estimate";
import type { ReferenceEstimate, UtmbIndexEstimate } from "../[slug]/race-time-estimates";

const inlineLinkClassName = "font-semibold text-brand hover:underline";

/**
 * « Combien de temps pour finir ? » block: the km-effort of the course, reference
 * times per runner level and per UTMB Index, then the personal estimate CTA. The
 * question heading matches how runners search for a race and gives each course
 * page unique, useful content.
 */
export function RaceTimeEstimates({
  race,
  estimates,
  indexEstimates,
  estimateHref,
  hasPublishedCutoffs = false,
}: {
  race: Pick<PublicRaceDetail, "id" | "slug" | "name" | "eventName" | "date" | "distanceKm" | "elevationGainM">;
  estimates: ReferenceEstimate[];
  indexEstimates: UtmbIndexEstimate[];
  estimateHref: string;
  /** The cutoff calculator then opens with the cutoffs of this course. */
  hasPublishedCutoffs?: boolean;
}) {
  if (!estimates.length) {
    // Without D+ there are no reference times; a known distance still gets a short notice.
    if (race.distanceKm === null || race.distanceKm <= 0) return null;
    return (
      <section className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground" aria-label="Temps estimé">
        Estimation disponible dès que le dénivelé est publié par l’organisateur.
      </section>
    );
  }

  return (
    <section id="temps" className="scroll-mt-16 space-y-3" aria-labelledby="race-time-heading">
      <h2 id="race-time-heading" className="text-xl font-bold text-foreground sm:text-2xl">
        Combien de temps pour finir {race.name} ?
      </h2>
      {race.distanceKm && race.elevationGainM ? (
        <p className="text-sm text-muted-foreground sm:text-base">
          {race.distanceKm.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km et{" "}
          {Math.round(race.elevationGainM).toLocaleString("fr-FR")} m de D+, soit{" "}
          <Link href={KM_EFFORT_CALCULATOR_PATH as Route} className={inlineLinkClassName}>
            {Math.round(getKmEffort(race.distanceKm, race.elevationGainM)).toLocaleString("fr-FR")} km-effort
          </Link>
          .
        </p>
      ) : null}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="grid grid-cols-3 divide-x divide-border">
          {estimates.map((estimate) => (
            <li key={estimate.key} className="px-2 py-3 text-center sm:px-4 sm:py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{estimate.label}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground sm:text-2xl">{formatDurationHm(estimate.totalSeconds)}</p>
              <p className="text-[11px] text-muted-foreground sm:text-xs">{formatPaceMinPerKm(estimate.flatPaceMinPerKm)} sur le plat</p>
            </li>
          ))}
        </ul>
        {indexEstimates.length ? (
          <details className="group border-t border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 marker:content-none sm:px-4">
              <h3 className="text-sm font-semibold text-foreground">Selon ton indice UTMB</h3>
              <DisclosureChevron />
            </summary>
            <ul className="grid grid-cols-4 gap-1.5 px-3 pb-3 sm:grid-cols-8 sm:gap-2 sm:px-4 sm:pb-4">
              {indexEstimates.map((estimate) => (
                <li key={estimate.utmbIndex} className="rounded-lg bg-muted/60 px-1 py-2 text-center">
                  <span className="block text-[11px] text-muted-foreground sm:text-xs">Indice {estimate.utmbIndex}</span>
                  <span className="block whitespace-nowrap text-sm font-bold tabular-nums text-foreground">
                    {formatDurationHm(estimate.totalSeconds)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        {/* Phones already have the hero button, then the fixed bottom bar. */}
        <div className="hidden gap-3 border-t border-border bg-brand-surface p-4 sm:flex sm:items-center sm:justify-between">
          <p className="text-sm text-foreground">
            <span className="font-semibold">Et toi ?</span> Ton allure sur le plat ou ton indice UTMB suffit pour obtenir ton temps et tes passages aux ravitos.
          </p>
          <Link
            href={estimateHref as Route}
            data-estimate-placement="estimates_section"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
          >
            Calculer mon temps
          </Link>
        </div>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        Repères calculés avec la distance, le dénivelé et la fatigue, hors pauses.{" "}
        {race.distanceKm && race.elevationGainM !== null ? (
          <>
            {hasPublishedCutoffs
              ? "Compare tes passages aux heures limites de cette course avec notre "
              : "Pour comparer tes passages aux heures limites du règlement, utilise notre "}
            <ToolCourseLink
              href={CUTOFF_CALCULATOR_PATH}
              className={inlineLinkClassName}
              course={{
                distanceKm: race.distanceKm,
                elevationGainM: race.elevationGainM,
                race: {
                  id: race.id,
                  slug: race.slug,
                  name: race.name,
                  eventName: race.eventName,
                  date: race.date,
                  distanceKm: race.distanceKm,
                  elevationGainM: race.elevationGainM,
                },
              }}
            >
              calculateur de barrières horaires
            </ToolCourseLink>
            .
          </>
        ) : null}
      </p>
    </section>
  );
}
