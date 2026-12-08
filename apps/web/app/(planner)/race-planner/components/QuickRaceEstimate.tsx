"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState, type FormEvent } from "react";

import { APP_INSTALL_HELP_URL, resolveAppStoreTarget, type AppStoreTarget } from "../../../../lib/app-store";
import { trackGoogleAnalyticsEvent } from "../../../../lib/google-analytics";
import { trackQuickEstimateCompleted } from "../../../../lib/product-analytics";
import { rememberFunnelSourceRace } from "../../../../lib/race-funnel-source";
import { FLAT_PACE_MAX, FLAT_PACE_MIN, formatDurationHm, formatPaceMinPerKm, type QuickEstimateResult } from "../utils/quick-estimate";
import { EstimateJourney, type EstimateJourneyStep } from "./EstimateJourney";

export const QUICK_ESTIMATE_STORAGE_KEY = "runner.quickEstimate";

export type StoredQuickEstimateInputs = { flatPaceMinPerKm: number | null; utmbIndex: number | null };

export function readStoredQuickEstimateInputs(): StoredQuickEstimateInputs | null {
  try {
    const raw = window.sessionStorage.getItem(QUICK_ESTIMATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredQuickEstimateInputs>;
    return {
      flatPaceMinPerKm: typeof parsed.flatPaceMinPerKm === "number" ? parsed.flatPaceMinPerKm : null,
      utmbIndex: typeof parsed.utmbIndex === "number" ? parsed.utmbIndex : null,
    };
  } catch {
    return null;
  }
}

/** Reference flat distance of the « temps sur le plat » input. */
const FLAT_REFERENCE_KM = 10;

type InputMode = "pace" | "flatTime";

/** Real starting values (not placeholders) so the first « Calculer » click works without typing. */
const MODE_DEFAULTS: Record<InputMode, { first: string; second: string }> = {
  pace: { first: "6", second: "30" },
  flatTime: { first: "55", second: "00" },
};
type RaceSummary = { id: string; name: string; slug: string; distanceKm: number | null; elevationGainM: number | null; date: string | null };
type EstimateResponse = {
  fromPace: QuickEstimateResult | null;
  fromUtmb: (QuickEstimateResult & { utmbIndex: number }) | null;
};

const inputClassName =
  "h-14 w-full rounded-xl border border-border bg-background px-3 text-center text-2xl font-bold tabular-nums text-foreground outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

const primaryButtonClassName =
  "group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-base font-semibold text-brand-foreground shadow-sm transition hover:bg-brand-light hover:shadow-md active:translate-y-px disabled:opacity-60";

const backButtonClassName =
  "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand underline-offset-4 hover:underline";

/** Shortest time the « calcul » screen stays up, so the step change reads as a transition and not a flicker. */
const MIN_COMPUTING_MS = 900;

const Metric = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0 rounded-xl bg-card/70 px-3 py-2">
    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
    <p className="truncate text-base font-bold text-foreground">{value}</p>
  </div>
);

const digits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

const kmLabel = (km: number) => km.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

function prefersReducedMotion() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Counts up to `target` seconds once, eased; jumps straight to the value when motion is reduced. */
function useCountUp(target: number, durationMs = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return value;
}

/** Compact race band shown on every step: the race stays in sight while the runner moves forward. */
function RaceBand({ race }: { race: RaceSummary | null }) {
  return (
    <div className="space-y-2 bg-brand px-4 py-4 text-brand-foreground sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] opacity-80">Gratuit · sans compte · 30 secondes</p>
      <p className="text-lg font-bold leading-tight">{race ? race.name : "Ta course"}</p>
      {race ? (
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          {race.distanceKm !== null ? <span className="rounded-full bg-white/15 px-3 py-1">{kmLabel(race.distanceKm)} km</span> : null}
          {race.elevationGainM !== null ? <span className="rounded-full bg-white/15 px-3 py-1">{Math.round(race.elevationGainM).toLocaleString("fr-FR")} m D+</span> : null}
          {race.date ? (
            <span className="rounded-full bg-white/15 px-3 py-1">
              {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${race.date.slice(0, 10)}T12:00:00Z`))}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** « Calcul » interlude: a runner dot shuttles along a moving trail while the estimate is computed. */
function ComputingTrail({ race }: { race: RaceSummary | null }) {
  const facts = [
    race?.distanceKm != null ? `${kmLabel(race.distanceKm)} km` : null,
    race?.elevationGainM != null ? `${Math.round(race.elevationGainM).toLocaleString("fr-FR")} m D+` : null,
  ].filter(Boolean);
  return (
    <div className="journey-step-in space-y-5 p-6 text-center sm:p-8" role="status" aria-live="polite">
      <div className="relative mx-auto h-6 max-w-xs">
        <span aria-hidden="true" className="journey-trail-dash absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2" />
        <span aria-hidden="true" className="absolute left-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-brand-border" />
        <span aria-hidden="true" className="absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-brand-border" />
        <span aria-hidden="true" className="journey-runner absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-card bg-brand shadow" />
      </div>
      <div className="space-y-1">
        <p className="text-lg font-semibold text-foreground">On calcule ton temps…</p>
        <p className="text-sm text-muted-foreground">
          {facts.length ? `Distance, dénivelé (${facts.join(", ")}) et fatigue sur la durée.` : "Distance, dénivelé et fatigue sur la durée."}
        </p>
      </div>
    </div>
  );
}

/** Course strip of the result: departure, each ravito and the finish placed by distance, revealed one by one. */
function CourseStrip({ checkpoints, totalKm }: { checkpoints: QuickEstimateResult["checkpoints"]; totalKm: number }) {
  if (!checkpoints.length || totalKm <= 0) return null;
  return (
    <div className="relative mx-2 mb-2 mt-6 h-10" aria-hidden="true">
      <span className="absolute inset-x-0 top-3 h-1 rounded-full bg-brand-border" />
      <span className="journey-grow absolute left-0 top-3 h-1 w-full rounded-full bg-brand" />
      <span className="absolute left-0 top-1.5 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-brand bg-card" />
      {checkpoints.map((checkpoint, index) => {
        const isFinish = index === checkpoints.length - 1;
        const left = Math.min(100, Math.max(0, (checkpoint.distanceKm / totalKm) * 100));
        return (
          <span
            key={`${checkpoint.name}-${checkpoint.distanceKm}`}
            className="journey-pop absolute top-1 -translate-x-1/2"
            style={{ left: `${left}%`, animationDelay: `${300 + index * 140}ms` }}
          >
            <span className={`block rounded-full border-2 border-card ${isFinish ? "h-5 w-5 bg-foreground" : "h-4 w-4 bg-brand"} shadow-sm`} />
          </span>
        );
      })}
      <span className="absolute left-0 top-7 text-[11px] font-semibold text-muted-foreground">Départ</span>
      <span className="absolute right-0 top-7 text-[11px] font-semibold text-muted-foreground">Arrivée</span>
    </div>
  );
}

type Phase = "pace" | "computing" | "result";

/**
 * Account-free estimate of a catalog race, told as a guided journey: one action per screen under the
 * `EstimateJourney` thread. Step 2 asks the flat pace (or a flat 10 km time) and/or the UTMB Index, a short
 * « calcul » interlude follows, then step 3 reveals the total time and ravito passages with one next step:
 * the free plan preview (`onOpenPlan`), where the visitor prepares the departure and the first aid station.
 */
export function QuickRaceEstimate({
  race,
  onOpenPlan,
  onChangeRace,
  isOpeningPlan = false,
}: {
  race: RaceSummary | null;
  /** Opens the free plan preview with the flat pace the estimate used (min/km). */
  onOpenPlan: (flatPaceMinPerKm: number) => void;
  /** Step 1 of the thread: choose another race. */
  onChangeRace?: () => void;
  isOpeningPlan?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("pace");
  const [mode, setMode] = useState<InputMode>("pace");
  const [firstValue, setFirstValue] = useState(MODE_DEFAULTS.pace.first);
  const [secondValue, setSecondValue] = useState(MODE_DEFAULTS.pace.second);
  const [utmbIndex, setUtmbIndex] = useState("");
  const [showUtmb, setShowUtmb] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EstimateResponse | null>(null);
  const [appTarget, setAppTarget] = useState<AppStoreTarget>({ url: APP_INSTALL_HELP_URL, platform: "fallback" });
  const topRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setAppTarget(resolveAppStoreTarget(window.navigator.userAgent));
    const stored = readStoredQuickEstimateInputs();
    if (stored?.flatPaceMinPerKm) {
      const totalSeconds = Math.round(stored.flatPaceMinPerKm * 60);
      setFirstValue(String(Math.floor(totalSeconds / 60)));
      setSecondValue(String(totalSeconds % 60).padStart(2, "0"));
    }
    if (stored?.utmbIndex) {
      setUtmbIndex(String(stored.utmbIndex));
      setShowUtmb(true);
    }
  }, []);

  const raceId = race?.id ?? null;
  useEffect(() => {
    rememberFunnelSourceRace(raceId);
    // Another race chosen from step 1: its estimate starts again at the allure (kept as typed).
    setPhase("pace");
    setResult(null);
  }, [raceId]);

  const goToPhase = (next: Phase) => {
    setPhase(next);
    // Keep the thread in view: each step starts at the top of the card.
    const top = topRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 0) topRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  };

  const switchMode = (next: InputMode) => {
    if (next === mode) return;
    setMode(next);
    setFirstValue(MODE_DEFAULTS[next].first);
    setSecondValue(MODE_DEFAULTS[next].second);
    setError(null);
  };

  /** Flat pace in min/km from the active input, or null when empty/invalid. */
  const readFlatPace = (): number | null => {
    if (!firstValue.trim()) return null;
    const first = Number(firstValue);
    const second = secondValue.trim() ? Number(secondValue) : 0;
    if (!Number.isFinite(first) || !Number.isFinite(second) || second > 59) return null;
    const minutes = first + second / 60;
    return mode === "pace" ? minutes : minutes / FLAT_REFERENCE_KM;
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!race) return;
    const flatPaceMinPerKm = readFlatPace();
    const index = utmbIndex.trim() ? Number(utmbIndex) : null;
    const hasPace = flatPaceMinPerKm !== null && flatPaceMinPerKm >= FLAT_PACE_MIN && flatPaceMinPerKm <= FLAT_PACE_MAX;
    const hasIndex = index !== null && Number.isFinite(index) && index > 0 && index <= 1000;
    if (!hasPace && !hasIndex) {
      setError(
        mode === "pace"
          ? "Indique ton allure sur le plat, entre 3:00 et 15:00 /km."
          : "Indique ton temps sur 10 km plat, entre 30 min et 2 h 30.",
      );
      return;
    }

    setError(null);
    goToPhase("computing");
    const minimumDelay = new Promise((resolve) => window.setTimeout(resolve, prefersReducedMotion() ? 0 : MIN_COMPUTING_MS));
    try {
      const [response] = await Promise.all([
        fetch("/api/race-estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            catalogRaceId: race.id,
            flatPaceMinPerKm: hasPace ? flatPaceMinPerKm : null,
            utmbIndex: hasIndex ? index : null,
          }),
        }),
        minimumDelay,
      ]);
      if (!response.ok) throw new Error("estimate failed");
      const data = (await response.json()) as EstimateResponse;
      if (!(data.fromPace ?? data.fromUtmb)) throw new Error("empty estimate");
      setResult(data);
      goToPhase("result");
      try {
        window.sessionStorage.setItem(
          QUICK_ESTIMATE_STORAGE_KEY,
          JSON.stringify({ flatPaceMinPerKm: hasPace ? flatPaceMinPerKm : null, utmbIndex: hasIndex ? index : null }),
        );
      } catch {
        // Storage is a convenience only.
      }
      trackQuickEstimateCompleted({
        input: hasPace && hasIndex ? "pace_and_utmb" : hasPace ? "pace" : "utmb",
        sourceRace: race.id,
      });
    } catch {
      setError("Impossible de calculer l’estimation pour le moment. Réessaie dans un instant.");
      goToPhase("pace");
    }
  }

  const primary = result?.fromPace ?? result?.fromUtmb ?? null;
  const secondary = result?.fromPace && result.fromUtmb ? result.fromUtmb : null;

  const openPlan = () => {
    if (!primary) return;
    trackGoogleAnalyticsEvent("quick estimate open plan", { event_category: "plan", race_id: race?.id });
    onOpenPlan(primary.flatPaceMinPerKm);
  };

  const journeyStep: EstimateJourneyStep = phase === "result" ? 3 : 2;
  const handleJourneyClick = (step: EstimateJourneyStep) => {
    if (step === 1) onChangeRace?.();
    if (step === 2) goToPhase("pace");
  };

  return (
    <section ref={topRef} className="mx-auto w-full max-w-xl scroll-mt-24 space-y-5" aria-labelledby="quick-estimate-heading">
      <EstimateJourney current={journeyStep} onStepClick={handleJourneyClick} />

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <RaceBand race={race} />

        {phase === "pace" ? (
          <form key="pace" onSubmit={submit} className="journey-step-in space-y-5 p-4 sm:p-6" noValidate>
            <div className="space-y-1">
              <h2 id="quick-estimate-heading" className="text-2xl font-bold leading-tight text-foreground">
                À quelle allure cours-tu sur le plat ?
              </h2>
              <p className="text-sm text-muted-foreground">
                On s’en sert pour calculer ton temps{race ? ` sur ${race.name}` : ""}, dénivelé compris.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Ce que tu connais">
              {(
                [
                  ["pace", "Mon allure /km"],
                  ["flatTime", "Mon temps sur 10 km"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => switchMode(value)}
                  className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition ${
                    mode === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-foreground">
                {mode === "pace" ? "Ton allure confortable sur le plat" : "Ton temps sur 10 km plat, sans forcer"}
              </legend>
              <div className="flex items-center gap-2">
                <input
                  aria-label={mode === "pace" ? "Minutes par kilomètre" : "Minutes"}
                  inputMode="numeric"
                  value={firstValue}
                  onChange={(event) => setFirstValue(digits(event.target.value, mode === "pace" ? 2 : 3))}
                  className={`${inputClassName} max-w-[6rem]`}
                />
                <span className="text-2xl font-bold text-muted-foreground">{mode === "pace" ? ":" : "min"}</span>
                <input
                  aria-label="Secondes"
                  inputMode="numeric"
                  value={secondValue}
                  onChange={(event) => setSecondValue(digits(event.target.value, 2))}
                  className={`${inputClassName} max-w-[5.5rem]`}
                />
                <span className="text-sm font-medium text-muted-foreground">{mode === "pace" ? "min/km" : "s"}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {mode === "pace" ? "L’allure d’un footing où tu peux encore parler." : "Un 10 km tranquille, pas ton record."}
              </p>
            </fieldset>

            {showUtmb ? (
              <div className="journey-step-in space-y-2">
                <label htmlFor="quick-estimate-utmb" className="block text-sm font-semibold text-foreground">Ton indice UTMB (optionnel)</label>
                <input
                  id="quick-estimate-utmb"
                  inputMode="numeric"
                  placeholder="Ex. 520"
                  value={utmbIndex}
                  onChange={(event) => setUtmbIndex(digits(event.target.value, 4))}
                  className={`${inputClassName} max-w-[9rem]`}
                />
              </div>
            ) : (
              <button type="button" onClick={() => setShowUtmb(true)} className="text-sm font-semibold text-brand underline-offset-4 hover:underline">
                + J’ai un indice UTMB
              </button>
            )}

            {error ? <p role="alert" className="text-sm font-medium text-pace-semantic-danger">{error}</p> : null}

            <button type="submit" className={primaryButtonClassName} disabled={!race}>
              Calculer mon temps
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
            </button>
          </form>
        ) : null}

        {phase === "computing" ? <ComputingTrail key="computing" race={race} /> : null}

        {phase === "result" && primary ? (
          <EstimateResult
            key="result"
            race={race}
            primary={primary}
            secondary={secondary}
            isOpeningPlan={isOpeningPlan}
            onOpenPlan={openPlan}
            onEditPace={() => goToPhase("pace")}
          />
        ) : null}
      </div>

      {phase === "result" ? (
        <p className="journey-step-in text-center text-sm text-muted-foreground" style={{ animationDelay: "600ms" }}>
          Tu préfères ton téléphone ?{" "}
          <a
            href={appTarget.url}
            target={appTarget.url.startsWith("https://") ? "_blank" : undefined}
            rel={appTarget.url.startsWith("https://") ? "noreferrer" : undefined}
            className="font-semibold text-brand underline-offset-4 hover:underline"
            onClick={() => trackGoogleAnalyticsEvent("quick estimate app click", { event_category: "plan", platform: appTarget.platform })}
          >
            Télécharge l’app gratuite
          </a>
        </p>
      ) : null}

      {race?.slug ? (
        <Link href={`/courses/${race.slug}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">
          ← Retour à la fiche {race.name}
        </Link>
      ) : null}
    </section>
  );
}

/** Step 3: the time counts up, the ravitos land on the course strip, then one next step. */
function EstimateResult({
  race,
  primary,
  secondary,
  isOpeningPlan,
  onOpenPlan,
  onEditPace,
}: {
  race: RaceSummary | null;
  primary: QuickEstimateResult;
  secondary: (QuickEstimateResult & { utmbIndex: number }) | null;
  isOpeningPlan: boolean;
  onOpenPlan: () => void;
  onEditPace: () => void;
}) {
  const displayedSeconds = useCountUp(primary.totalSeconds);
  const checkpoints = primary.checkpoints;
  // `checkpoints` lists the aid stations then « Arrivée » (no departure).
  const aidStationCount = Math.max(0, checkpoints.length - 1);
  const firstAidStation = checkpoints.length > 1 ? checkpoints[0] : null;
  const totalKm = race?.distanceKm ?? checkpoints.at(-1)?.distanceKm ?? 0;
  const revealDelay = 300 + checkpoints.length * 140;

  return (
    <div className="journey-step-in space-y-5 p-4 sm:p-6" aria-live="polite">
      <div>
        <h2 id="quick-estimate-heading" className="text-sm font-semibold text-brand">Ton temps estimé</h2>
        <p className="text-5xl font-bold tracking-tight text-foreground tabular-nums sm:text-6xl" aria-label={formatDurationHm(primary.totalSeconds)}>
          {formatDurationHm(displayedSeconds)}
        </p>
        {secondary ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Avec ton indice UTMB {secondary.utmbIndex} : <span className="font-semibold text-foreground">{formatDurationHm(secondary.totalSeconds)}</span>
          </p>
        ) : null}
        <CourseStrip checkpoints={checkpoints} totalKm={totalKm} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Metric label="Allure moyenne" value={formatPaceMinPerKm(primary.averagePaceMinPerKm)} />
          <Metric label="Base sur le plat" value={formatPaceMinPerKm(primary.flatPaceMinPerKm)} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Calculé sur la distance, le dénivelé et la fatigue, hors pauses aux ravitos.</p>
      </div>

      {checkpoints.length > 1 ? (
        <div className="rounded-xl border border-border">
          <p className="border-b border-border px-4 py-2.5 text-sm font-semibold text-foreground">Tes passages aux ravitos</p>
          <ol className="max-h-64 divide-y divide-border overflow-y-auto">
            {checkpoints.map((checkpoint, index) => (
              <li
                key={`${checkpoint.name}-${checkpoint.distanceKm}`}
                className="journey-step-in flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                style={{ animationDelay: `${300 + index * 140}ms` }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground">{checkpoint.name}</span>
                  <span className="text-xs text-muted-foreground">km {kmLabel(checkpoint.distanceKm)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatDurationHm(checkpoint.elapsedSeconds)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="journey-step-in space-y-4 rounded-2xl border-2 border-brand bg-brand-surface p-4 sm:p-5" style={{ animationDelay: `${revealDelay}ms` }}>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">Dernière étape · gratuit</p>
          <h3 className="text-xl font-bold leading-tight text-foreground">Maintenant, ton plan de course</h3>
          <p className="text-sm text-muted-foreground">
            {firstAidStation
              ? `Ce que tu emportes au départ, ce que tu manges et bois jusqu’à ${firstAidStation.name} (km ${kmLabel(firstAidStation.distanceKm)}).`
              : "Ce que tu emportes au départ, ce que tu manges et bois, tes heures de passage."}
          </p>
        </div>
        <ul className="space-y-1.5 text-sm text-foreground">
          <li className="flex gap-2"><span aria-hidden className="font-bold text-brand">✓</span>Glucides, eau et sodium calculés pour ton allure</li>
          <li className="flex gap-2"><span aria-hidden className="font-bold text-brand">✓</span>Tes gels, barres et boissons placés au bon moment</li>
          <li className="flex gap-2">
            <span aria-hidden className="font-bold text-brand">✓</span>
            {aidStationCount > 1
              ? `Tes ${aidStationCount} ravitos et tes heures de passage`
              : aidStationCount === 1
                ? "Ton ravito et ton heure de passage"
                : "Tes heures de passage jusqu’à l’arrivée"}
          </li>
        </ul>
        <button type="button" onClick={onOpenPlan} className={primaryButtonClassName} disabled={isOpeningPlan}>
          {isOpeningPlan ? "Ouverture du plan…" : "Voir mon plan de course"}
          {isOpeningPlan ? null : <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          Gratuit et sans compte : ton départ et ton premier ravito. Le plan complet (tous les ravitos, fiche à imprimer, assistance) se débloque ensuite.
        </p>
      </div>

      <button type="button" onClick={onEditPace} className={backButtonClassName}>
        ← Modifier mon allure
      </button>
    </div>
  );
}
