import type { Route } from "next";
import Link from "next/link";

import { getKmEffort } from "../../../lib/km-effort";
import type { PublicRaceDetail } from "../../../lib/public-race-detail";
import { KM_EFFORT_CALCULATOR_PATH } from "../../../lib/public-tools";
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
  cutoffHref = null,
}: {
  race: Pick<PublicRaceDetail, "name" | "distanceKm" | "elevationGainM">;
  estimates: ReferenceEstimate[];
  indexEstimates: UtmbIndexEstimate[];
  estimateHref: string;
  /** Anchor of the published cutoffs on the same page, when the course has some. */
  cutoffHref?: string | null;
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
          <div className="space-y-2 border-t border-border p-3 sm:p-4">
            <h3 className="text-sm font-semibold text-foreground">Selon ton indice UTMB</h3>
            <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-8 sm:gap-2">
              {indexEstimates.map((estimate) => (
                <li key={estimate.utmbIndex} className="rounded-lg bg-muted/60 px-1 py-2 text-center">
                  <span className="block text-[11px] text-muted-foreground sm:text-xs">Indice {estimate.utmbIndex}</span>
                  <span className="block whitespace-nowrap text-sm font-bold tabular-nums text-foreground">
                    {formatDurationHm(estimate.totalSeconds)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-col gap-3 border-t border-border bg-brand-surface p-4 sm:flex-row sm:items-center sm:justify-between">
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
        Estimations Pace Yourself à partir de la distance, du dénivelé et de la fatigue, hors pauses. L’indice UTMB est
        converti en allure, c’est une approximation.{" "}
        {cutoffHref ? (
          <>
            Vérifie que ton temps passe les{" "}
            <a href={cutoffHref} className={inlineLinkClassName}>barrières horaires de la course</a>.
          </>
        ) : (
          "Ces temps ne remplacent pas les barrières horaires officielles."
        )}
      </p>
    </section>
  );
}
