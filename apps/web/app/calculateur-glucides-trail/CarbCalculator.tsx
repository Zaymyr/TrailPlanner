"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type SVGProps } from "react";

import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { estimateCarbs } from "../../lib/carb-calculator";
import {
  buildCarbCalculatorShareUrl,
  formatCarbComparison,
  getAverageSpeed,
  getCarbComparison,
  parseSharedCarbCalculatorState,
  selectCarbComparison,
  selectCarbJoke,
  type CarbComparisonId,
  type CarbJokeId,
} from "../../lib/carb-calculator-fun";
import {
  CARB_CALCULATOR_PRESETS,
  CARB_GAUGE_MAX,
  buildFuelSlots,
  formatCount,
  formatDurationHours,
  getCarbEquivalents,
  getGaugeRatio,
  getGelIntervalMinutes,
  getGelsPerHour,
  type CarbCalculatorPreset,
} from "../../lib/carb-calculator-plan";
import { CARB_CALCULATOR_RESULT_PATH } from "../../lib/carb-calculator-embed";

type ComparisonStatus = "idle" | "calculating" | "ready";
type ShareStatus = "idle" | "shared" | "copied" | "error";

export type CarbCalculatorVariant = "page" | "embed";

type CarbCalculatorProps = {
  variant?: CarbCalculatorVariant;
};

const COMPARISON_DELAY_MS = 800;

const getToleranceLabel = (value: number) => {
  if (value <= 25) return "J’ai souvent des nausées";
  if (value <= 65) return "Ça passe généralement bien";
  return "Je mange facilement en courant";
};

function RunnerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="14.5" cy="4.5" r="2.25" fill="currentColor" />
      <path
        d="m12.8 8.2-2.9 3.1 3.2 2.1 2.4 3.5m-2.7-8.7 3.2 2.4 3.1-.8M13.1 13.4l-3.5 5.1m5.9-1.6 2.2 2.6M9.9 11.3 6.2 9.7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="18" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="6" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="18" cy="19" r="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="m8.3 10.9 7.4-4.5M8.3 13.1l7.4 4.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

type SliderFieldProps = {
  label: string;
  output: ReactNode;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  legend: ReactNode;
  stackedOutput?: boolean;
};

function SliderField({ label, output, valueText, min, max, step, value, onChange, legend, stackedOutput }: SliderFieldProps) {
  const progress = ((value - min) / (max - min)) * 100;

  return (
    <label className="block space-y-3 text-sm font-semibold text-foreground">
      <span
        className={
          stackedOutput
            ? "flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            : "flex items-center justify-between gap-4"
        }
      >
        <span>{label}</span>
        <output
          className={
            stackedOutput
              ? "text-base font-bold leading-snug text-brand sm:text-right"
              : "shrink-0 rounded-full bg-brand-surface px-3 py-1 text-base font-bold tabular-nums text-brand"
          }
        >
          {output}
        </output>
      </span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{
          background: `linear-gradient(to right, hsl(var(--brand)) ${progress}%, hsl(var(--muted)) ${progress}%)`,
        }}
        className="h-2 w-full cursor-pointer appearance-none rounded-full accent-[hsl(var(--brand))]"
      />
      {legend}
    </label>
  );
}

function CarbGauge({ carbsPerHour, rangeMin, rangeMax }: { carbsPerHour: number; rangeMin: number; rangeMax: number }) {
  const ratio = getGaugeRatio(carbsPerHour);
  const rangeStart = getGaugeRatio(rangeMin);
  const rangeLength = Math.max(0, getGaugeRatio(rangeMax) - rangeStart);
  const arc = "M 20 100 A 80 80 0 0 1 180 100";
  const angle = Math.PI * (1 - ratio);
  const needleX = 100 + 80 * Math.cos(angle);
  const needleY = 100 - 80 * Math.sin(angle);

  return (
    <div className="relative mx-auto w-full max-w-[18rem]">
      <svg viewBox="0 0 200 116" className="mb-6 w-full" aria-hidden="true">
        <path d={arc} pathLength={100} fill="none" stroke="hsl(var(--muted))" strokeWidth="16" strokeLinecap="round" />
        <path
          d={arc}
          pathLength={100}
          fill="none"
          stroke="hsl(var(--brand) / 0.25)"
          strokeWidth="16"
          strokeDasharray={`${rangeLength * 100} 200`}
          strokeDashoffset={-rangeStart * 100}
          className="transition-all duration-500 ease-out motion-reduce:transition-none"
        />
        <path
          d={arc}
          pathLength={100}
          fill="none"
          stroke="hsl(var(--brand))"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${ratio * 100} 200`}
          className="transition-all duration-500 ease-out motion-reduce:transition-none"
        />
        <circle
          cx={needleX}
          cy={needleY}
          r="9"
          fill="hsl(var(--card))"
          stroke="hsl(var(--brand))"
          strokeWidth="4"
          className="transition-all duration-500 ease-out motion-reduce:transition-none"
        />
        <text x="20" y="114" textAnchor="middle" className="fill-muted-foreground text-[9px]">
          0
        </text>
        <text x="180" y="114" textAnchor="middle" className="fill-muted-foreground text-[9px]">
          {CARB_GAUGE_MAX}
        </text>
      </svg>
      <div className="absolute inset-x-0 -bottom-1 text-center">
        <p className="text-5xl font-bold tabular-nums tracking-tight text-foreground">{carbsPerHour}</p>
        <p className="text-sm font-semibold text-brand">g de glucides / heure</p>
      </div>
    </div>
  );
}

function FuelTimeline({ duration, carbsPerHour }: { duration: number; carbsPerHour: number }) {
  const slots = buildFuelSlots(duration, carbsPerHour);
  if (slots.length === 0) return null;
  const gelsPerHour = getGelsPerHour(carbsPerHour);

  return (
    <div className="space-y-2">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Heure par heure</p>
      <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-6" aria-label="Apport conseillé heure par heure">
        {slots.map((slot) => {
          const gels = Math.round(gelsPerHour * slot.fraction * 2) / 2;
          return (
            <li
              key={slot.hour}
              className="flex min-w-0 flex-col items-center gap-1 rounded-lg border border-brand-border/60 bg-card px-1 py-2"
              style={{ opacity: 0.55 + 0.45 * slot.fraction }}
            >
              <span className="text-[11px] font-semibold text-muted-foreground">H{slot.hour}</span>
              <span className="text-sm font-bold tabular-nums text-foreground">{slot.grams} g</span>
              <span className="flex h-2 items-center gap-0.5" aria-label={`${formatCount(gels)} gel(s)`}>
                {Array.from({ length: Math.ceil(gels) }, (_, index) => (
                  <span
                    key={index}
                    className={`h-2 rounded-full bg-brand ${index + 1 > gels ? "w-1" : "w-2"}`}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">Chaque point vert = 1 gel de 25 g (ou l’équivalent en boisson ou barre).</p>
    </div>
  );
}

export function CarbCalculator({ variant = "page" }: CarbCalculatorProps) {
  const isEmbed = variant === "embed";
  const [duration, setDuration] = useState(6);
  const [distance, setDistance] = useState(40);
  const [elevation, setElevation] = useState(2000);
  const [digestiveTolerance, setDigestiveTolerance] = useState(50);
  const [activePresetId, setActivePresetId] = useState<CarbCalculatorPreset["id"] | null>("marathon");
  const [comparisonStatus, setComparisonStatus] = useState<ComparisonStatus>("idle");
  const [comparisonId, setComparisonId] = useState<CarbComparisonId | null>(null);
  const [jokeId, setJokeId] = useState<CarbJokeId | null>(null);
  const [shareStatus, setShareStatus] = useState<ShareStatus>("idle");
  const comparisonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastComparisonIdRef = useRef<CarbComparisonId | null>(null);
  const lastJokeIdRef = useRef<CarbJokeId | null>(null);

  const estimate = useMemo(
    () => estimateCarbs({ durationHours: duration, digestiveTolerance }),
    [duration, digestiveTolerance],
  );
  const equivalents = getCarbEquivalents(estimate.totalCarbs);
  const gelInterval = getGelIntervalMinutes(estimate.carbsPerHour);
  const comparison = comparisonId ? getCarbComparison(comparisonId) : null;
  const comparisonCopy =
    comparison && jokeId ? formatCarbComparison(comparison, { duration, distance, elevation, jokeId }) : null;

  useEffect(() => {
    const sharedState = parseSharedCarbCalculatorState(window.location.search);
    if (!sharedState) return;

    setDuration(sharedState.duration);
    setDistance(sharedState.distance);
    setElevation(sharedState.elevation);
    setDigestiveTolerance(sharedState.tolerance);
    setActivePresetId(null);
    setComparisonId(sharedState.comparisonId);
    setJokeId(sharedState.jokeId);
    lastComparisonIdRef.current = sharedState.comparisonId;
    lastJokeIdRef.current = sharedState.jokeId;
    setComparisonStatus("ready");
  }, []);

  useEffect(
    () => () => {
      if (comparisonTimerRef.current) clearTimeout(comparisonTimerRef.current);
    },
    [],
  );

  const onInputChange = () => {
    setActivePresetId(null);
    setShareStatus("idle");
  };

  const applyPreset = (preset: CarbCalculatorPreset) => {
    setDuration(preset.duration);
    setDistance(preset.distance);
    setElevation(preset.elevation);
    setActivePresetId(preset.id);
    setShareStatus("idle");
  };

  const pickComparison = () => {
    const nextComparison = selectCarbComparison(lastComparisonIdRef.current);
    const nextJoke = selectCarbJoke(lastJokeIdRef.current);
    lastComparisonIdRef.current = nextComparison.id;
    lastJokeIdRef.current = nextJoke.id;
    return { comparisonId: nextComparison.id, jokeId: nextJoke.id };
  };

  const handleCompare = () => {
    if (comparisonTimerRef.current) clearTimeout(comparisonTimerRef.current);
    setComparisonStatus("calculating");
    setShareStatus("idle");

    comparisonTimerRef.current = setTimeout(() => {
      const next = pickComparison();
      setComparisonId(next.comparisonId);
      setJokeId(next.jokeId);
      setComparisonStatus("ready");
      comparisonTimerRef.current = null;
    }, COMPARISON_DELAY_MS);
  };

  const handleShare = async () => {
    let sharedComparisonId = comparisonId;
    let sharedJokeId = jokeId;
    if (!sharedComparisonId || !sharedJokeId) {
      const next = pickComparison();
      sharedComparisonId = next.comparisonId;
      sharedJokeId = next.jokeId;
    }

    const shareUrl = buildCarbCalculatorShareUrl(new URL(CARB_CALCULATOR_RESULT_PATH, window.location.origin).toString(), {
      duration,
      tolerance: digestiveTolerance,
      distance,
      elevation,
      comparisonId: sharedComparisonId,
      jokeId: sharedJokeId,
    });
    const text = `Mon objectif trail : ${estimate.carbsPerHour} g de glucides par heure, soit ${estimate.totalCarbs} g sur ${distance} km. Et toi ?`;

    setShareStatus("idle");

    if (navigator.share) {
      try {
        await navigator.share({ title: "Mon objectif de glucides en trail", text, url: shareUrl });
        setShareStatus("shared");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus("copied");
    } catch {
      setShareStatus("error");
    }
  };

  const averageSpeed = getAverageSpeed(distance, duration).toFixed(1).replace(".", ",");

  return (
    <div className={isEmbed ? "grid min-w-0 gap-4 md:grid-cols-2" : "grid min-w-0 gap-6 lg:grid-cols-[1fr_1fr]"}>
      <Card className="min-w-0 self-start">
        <CardContent className={isEmbed ? "space-y-6 py-5" : "space-y-7 py-7"}>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Votre course</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CARB_CALCULATOR_PRESETS.map((preset) => {
                const isActive = preset.id === activePresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => applyPreset(preset)}
                    className={`min-h-11 rounded-lg border px-2 py-1.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      isActive
                        ? "border-brand bg-brand text-brand-foreground"
                        : "border-border bg-card text-foreground hover:border-brand-border hover:bg-brand-surface"
                    }`}
                  >
                    <span className="block text-sm font-bold leading-tight">{preset.label}</span>
                    <span className={`block text-[11px] leading-tight ${isActive ? "text-brand-foreground/85" : "text-muted-foreground"}`}>
                      {preset.detail}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <SliderField
            label="Durée prévue"
            output={formatDurationHours(duration)}
            valueText={formatDurationHours(duration)}
            min={0.5}
            max={30}
            step={0.5}
            value={duration}
            onChange={(next) => {
              setDuration(next);
              onInputChange();
            }}
            legend={
              <span className="flex justify-between text-xs font-normal text-muted-foreground">
                <span>30 min</span>
                <span>30 h</span>
              </span>
            }
          />

          <SliderField
            label="Distance"
            output={`${distance} km`}
            valueText={`${distance} kilomètres`}
            min={5}
            max={200}
            step={5}
            value={distance}
            onChange={(next) => {
              setDistance(next);
              onInputChange();
            }}
            legend={
              <span className="flex justify-between text-xs font-normal text-muted-foreground">
                <span>5 km</span>
                <span>200 km</span>
              </span>
            }
          />

          <SliderField
            label="Dénivelé positif"
            output={`${elevation.toLocaleString("fr-FR")} m`}
            valueText={`${elevation.toLocaleString("fr-FR")} mètres`}
            min={0}
            max={15000}
            step={100}
            value={elevation}
            onChange={(next) => {
              setElevation(next);
              onInputChange();
            }}
            legend={
              <span className="flex justify-between text-xs font-normal text-muted-foreground">
                <span>0 m</span>
                <span>15 000 m</span>
              </span>
            }
          />

          <SliderField
            label="Tolérance digestive pendant l’effort"
            output={getToleranceLabel(digestiveTolerance)}
            valueText={getToleranceLabel(digestiveTolerance)}
            min={0}
            max={100}
            step={5}
            value={digestiveTolerance}
            stackedOutput
            onChange={(next) => {
              setDigestiveTolerance(next);
              setShareStatus("idle");
            }}
            legend={
              <span className="grid grid-cols-3 gap-2 text-xs font-normal leading-tight text-muted-foreground">
                <span>Nausées fréquentes</span>
                <span className="text-center">Plutôt à l’aise</span>
                <span className="text-right">Très facile</span>
              </span>
            }
          />
        </CardContent>
      </Card>

      <Card className="min-w-0 border-brand-border bg-brand-surface/50">
        <CardContent className={isEmbed ? "space-y-5 py-5" : "space-y-6 py-7"}>
          <div className="space-y-2 text-center" aria-live="polite">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Votre objectif à tester</p>
            {estimate.carbsPerHour > 0 ? (
              <>
                <CarbGauge
                  carbsPerHour={estimate.carbsPerHour}
                  rangeMin={estimate.rangeMin}
                  rangeMax={estimate.rangeMax}
                />
                <p className="text-sm text-muted-foreground">
                  Repère pour {formatDurationHours(duration)} d’effort : {estimate.rangeMin} à {estimate.rangeMax} g/h
                </p>
              </>
            ) : (
              <div className="space-y-2 py-6">
                <p className="text-4xl font-bold text-foreground">0 g/h</p>
                <p className="text-sm text-muted-foreground">
                  Sous 45 minutes, pas besoin de manger : un bon petit-déjeuner et de l’eau suffisent.
                </p>
              </div>
            )}
          </div>

          {estimate.carbsPerHour > 0 ? (
            <>
              <dl className="grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Total course</dt>
                  <dd className="text-lg font-bold tabular-nums text-foreground sm:text-xl">{estimate.totalCarbs} g</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">1 gel toutes les</dt>
                  <dd className="text-lg font-bold tabular-nums text-foreground sm:text-xl">{gelInterval} min</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Allure moyenne</dt>
                  <dd className="text-lg font-bold tabular-nums text-foreground sm:text-xl">{averageSpeed} km/h</dd>
                </div>
              </dl>

              <FuelTimeline duration={duration} carbsPerHour={estimate.carbsPerHour} />

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Ce que ça représente</p>
                <ul className="grid gap-1.5 text-sm">
                  {equivalents.map((equivalent) => (
                    <li key={equivalent.id} className="flex items-baseline justify-between gap-3 rounded-lg bg-card px-3 py-2">
                      <span className="min-w-0 text-foreground">
                        <span aria-hidden="true">{equivalent.emoji} </span>
                        {equivalent.label}
                        <span className="text-xs text-muted-foreground"> ({equivalent.carbsGrams} g)</span>
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-foreground">{formatCount(equivalent.count)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : null}

          {!isEmbed ? (
            <aside className="min-w-0 space-y-3 rounded-xl border border-brand-border bg-card p-4">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Le verdict du jour</p>
              {comparisonStatus === "ready" && comparison && comparisonCopy ? (
                <div className="space-y-2" aria-live="polite">
                  <p className="text-base font-bold leading-6 text-foreground sm:text-lg">{comparisonCopy.headline}</p>
                  <p className="text-base font-semibold leading-6 text-brand sm:text-lg">{comparisonCopy.punchline}</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    <a
                      href={comparison.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-brand underline-offset-2 hover:underline"
                    >
                      {comparison.athlete} · {comparison.race} {comparison.year} · {comparison.finishTime}
                    </a>
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
                  {comparisonStatus === "calculating"
                    ? "Le petit traileur fait les calculs…"
                    : "Votre allure face à une légende de l’ultra, sur votre distance. Âmes sensibles s’abstenir."}
                </p>
              )}
              <Button
                type="button"
                variant={comparisonStatus === "ready" ? "outline" : "default"}
                disabled={comparisonStatus === "calculating"}
                aria-busy={comparisonStatus === "calculating"}
                onClick={handleCompare}
                className="h-11 w-full px-4 sm:w-auto"
              >
                <span
                  className={`inline-flex ${comparisonStatus === "calculating" ? "motion-safe:animate-bounce" : ""}`}
                >
                  <RunnerIcon className="h-5 w-5" />
                </span>
                {comparisonStatus === "ready" ? "Une autre légende" : "Me comparer aux élites"}
              </Button>
            </aside>
          ) : null}

          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={handleShare} className="h-11 flex-1 px-4">
                <ShareIcon className="h-5 w-5" />
                Partager mon résultat
              </Button>
              {isEmbed ? (
                <a
                  href="/race-planner?utm_source=widget-glucides"
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-md bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
                >
                  Plan complet par ravito
                </a>
              ) : null}
            </div>
            <p className="min-h-5 text-sm text-muted-foreground" role="status" aria-live="polite">
              {shareStatus === "copied" && "Lien copié ! Prêt à faire souffrir quelques egos."}
              {shareStatus === "shared" && "Résultat partagé !"}
              {shareStatus === "error" && "Impossible de copier le lien sur ce navigateur."}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
