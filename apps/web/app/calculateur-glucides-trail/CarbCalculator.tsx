"use client";

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode, type SVGProps } from "react";

import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { RunnerIcon } from "../../components/tools/RunnerIcon";
import { ToolPresetGrid } from "../../components/tools/ToolPresetGrid";
import { ToolResultWaiting } from "../../components/tools/ToolResultWaiting";
import { estimateCarbs } from "../../lib/carb-calculator";
import {
  buildCarbCalculatorShareUrl,
  getAverageSpeed,
  getCarbJoke,
  parseSharedCarbCalculatorState,
  selectCarbComparison,
  selectCarbJoke,
  type CarbComparisonId,
  type CarbJokeId,
} from "../../lib/carb-calculator-fun";
import {
  CARB_CALCULATOR_LIMITS,
  CARB_CALCULATOR_PRESETS,
  CARB_GAUGE_MAX,
  formatCount,
  formatDurationHours,
  getCarbEquivalents,
  getGaugeRatio,
  toCarbCalculatorSliders,
  type CarbCalculatorPreset,
} from "../../lib/carb-calculator-plan";
import {
  CARB_BRAND_PARAM,
  CARB_BRAND_PRODUCTS_API_PATH,
  CARB_BRAND_PRODUCTS_PARAM,
  buildBrandMix,
  carbBrandProductsResponseSchema,
  formatBrandMixCount,
  parseBrandParam,
  parseProductSlugsParam,
  pickBrandProducts,
  type CarbBrandProduct,
} from "../../lib/carb-calculator-brand";
import { CARB_CALCULATOR_RESULT_PATH } from "../../lib/carb-calculator-embed";
import { trackToolCalculated, trackToolCtaClicked } from "../../lib/product-analytics";
import { TRAIL_TIME_CALCULATOR_PATH } from "../../lib/public-tools";
import { handOverToolCourse, takeHandedOverToolCourse } from "../../lib/tool-course";

type CalculationStatus = "idle" | "calculating" | "ready";
type ShareStatus = "idle" | "shared" | "copied" | "error";

export type CarbCalculatorVariant = "page" | "embed";

type CarbCalculatorProps = {
  variant?: CarbCalculatorVariant;
};

const CALCULATION_DELAY_MS = 800;

type CalculatedInput = {
  duration: number;
  tolerance: number;
  distance: number;
  elevation: number;
};

const getToleranceLabel = (value: number) => {
  if (value <= 25) return "J’ai souvent des nausées";
  if (value <= 65) return "Ça passe généralement bien";
  return "Je mange facilement en courant";
};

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
  disabled: boolean;
  legend: ReactNode;
  stackedOutput?: boolean;
};

function SliderField({ label, output, valueText, min, max, step, value, onChange, disabled, legend, stackedOutput }: SliderFieldProps) {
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
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{
          background: `linear-gradient(to right, hsl(var(--brand)) ${progress}%, hsl(var(--muted)) ${progress}%)`,
        }}
        className="h-2 w-full cursor-pointer appearance-none rounded-full accent-[hsl(var(--brand))] disabled:cursor-wait disabled:opacity-60"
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

type BrandCatalog = { brand: string; products: CarbBrandProduct[] };

/** Loads the products of the brand named by `?marque=` on the framed widget page. */
function useBrandCatalog(enabled: boolean): BrandCatalog | null {
  const [catalog, setCatalog] = useState<BrandCatalog | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const params = new URLSearchParams(window.location.search);
    const brand = parseBrandParam(params.get(CARB_BRAND_PARAM));
    if (!brand) return;
    const preferredSlugs = parseProductSlugsParam(params.get(CARB_BRAND_PRODUCTS_PARAM));
    const controller = new AbortController();

    fetch(`${CARB_BRAND_PRODUCTS_API_PATH}?${CARB_BRAND_PARAM}=${encodeURIComponent(brand)}`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        const parsed = carbBrandProductsResponseSchema.safeParse(payload);
        if (!parsed.success || !parsed.data.brand) return;
        const products = pickBrandProducts(parsed.data.products, preferredSlugs);
        if (products.length > 0) setCatalog({ brand: parsed.data.brand, products });
      })
      .catch(() => {
        // Unknown brand or network failure: the widget keeps its generic equivalents.
      });

    return () => controller.abort();
  }, [enabled]);

  return catalog;
}

function BrandMix({ catalog, totalCarbs }: { catalog: BrandCatalog; totalCarbs: number }) {
  const mix = buildBrandMix(totalCarbs, catalog.products);
  if (!mix) return null;

  return (
    <div className="min-w-0 space-y-2">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Avec les produits {catalog.brand}</p>
      <ul className="grid min-w-0 grid-cols-1 gap-1.5 text-sm">
        {mix.lines.map((line) => (
          <li key={line.product.slug} className="flex min-w-0 items-center gap-3 rounded-lg bg-card px-3 py-2">
            {line.product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- catalog images live on arbitrary brand hosts
              <img src={line.product.imageUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-contain" />
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-foreground">{formatBrandMixCount(line)}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {line.product.name} · {formatCount(line.product.carbsGrams)} g l’unité
              </span>
            </span>
            {line.product.url ? (
              <a
                href={line.product.url}
                target="_blank"
                rel="noopener"
                className="shrink-0 rounded-md border border-brand-border px-2.5 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand-surface"
              >
                Acheter
              </a>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Soit environ {mix.totalCarbs} g de glucides au total.</p>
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
  const [status, setStatus] = useState<CalculationStatus>("idle");
  const [calculatedInput, setCalculatedInput] = useState<CalculatedInput | null>(null);
  const [comparisonId, setComparisonId] = useState<CarbComparisonId | null>(null);
  const [jokeId, setJokeId] = useState<CarbJokeId | null>(null);
  const [shareStatus, setShareStatus] = useState<ShareStatus>("idle");
  const calculationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastComparisonIdRef = useRef<CarbComparisonId | null>(null);
  const lastJokeIdRef = useRef<CarbJokeId | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const shouldFocusResultRef = useRef(false);
  const brandCatalog = useBrandCatalog(isEmbed);

  const estimate = useMemo(
    () =>
      calculatedInput
        ? estimateCarbs({ durationHours: calculatedInput.duration, digestiveTolerance: calculatedInput.tolerance })
        : null,
    [calculatedInput],
  );
  // Only the short joke is shown. A comparison id is still drawn so share links keep their format.
  const joke = getCarbJoke(jokeId);

  useEffect(() => {
    const sharedState = parseSharedCarbCalculatorState(window.location.search);
    if (!sharedState) {
      // The time calculator only fills the sliders: the runner still asks for the result.
      const handedOver = isEmbed ? null : takeHandedOverToolCourse();
      if (!handedOver?.durationHours) return;
      const sliders = toCarbCalculatorSliders({ ...handedOver, durationHours: handedOver.durationHours });
      setDuration(sliders.duration);
      setDistance(sliders.distance);
      setElevation(sliders.elevation);
      setActivePresetId(null);
      return;
    }

    setDuration(sharedState.duration);
    setDistance(sharedState.distance);
    setElevation(sharedState.elevation);
    setDigestiveTolerance(sharedState.tolerance);
    setActivePresetId(null);
    setCalculatedInput({
      duration: sharedState.duration,
      tolerance: sharedState.tolerance,
      distance: sharedState.distance,
      elevation: sharedState.elevation,
    });
    setComparisonId(sharedState.comparisonId);
    setJokeId(sharedState.jokeId);
    lastComparisonIdRef.current = sharedState.comparisonId;
    lastJokeIdRef.current = sharedState.jokeId;
    setStatus("ready");
  }, [isEmbed]);

  useEffect(() => {
    if (status !== "ready" || !shouldFocusResultRef.current) return;
    shouldFocusResultRef.current = false;
    resultRef.current?.focus();
  }, [status]);

  useEffect(
    () => () => {
      if (calculationTimerRef.current) clearTimeout(calculationTimerRef.current);
    },
    [],
  );

  // Any change hides the result until the runner asks for a new calculation.
  const resetResult = () => {
    setStatus("idle");
    setCalculatedInput(null);
    setComparisonId(null);
    setJokeId(null);
    setShareStatus("idle");
  };

  const onSliderChange = () => {
    setActivePresetId(null);
    resetResult();
  };

  const applyPreset = (preset: CarbCalculatorPreset) => {
    setDuration(preset.duration);
    setDistance(preset.distance);
    setElevation(preset.elevation);
    setActivePresetId(preset.id);
    resetResult();
  };

  const handleCalculate = () => {
    if (calculationTimerRef.current) clearTimeout(calculationTimerRef.current);

    const nextInput = { duration, tolerance: digestiveTolerance, distance, elevation };
    setStatus("calculating");
    setCalculatedInput(null);
    setComparisonId(null);
    setJokeId(null);
    setShareStatus("idle");

    calculationTimerRef.current = setTimeout(() => {
      const nextComparison = selectCarbComparison(lastComparisonIdRef.current);
      const nextJoke = selectCarbJoke(lastJokeIdRef.current);
      lastComparisonIdRef.current = nextComparison.id;
      lastJokeIdRef.current = nextJoke.id;
      shouldFocusResultRef.current = true;
      setCalculatedInput(nextInput);
      setComparisonId(nextComparison.id);
      setJokeId(nextJoke.id);
      setStatus("ready");
      if (!isEmbed) trackToolCalculated({ tool: "carbs", input: activePresetId ? "preset" : "figures" });
      calculationTimerRef.current = null;
    }, CALCULATION_DELAY_MS);
  };

  const handleShare = async () => {
    if (!estimate || !comparisonId || !calculatedInput || !jokeId) return;

    const shareUrl = buildCarbCalculatorShareUrl(new URL(CARB_CALCULATOR_RESULT_PATH, window.location.origin).toString(), {
      duration: calculatedInput.duration,
      tolerance: calculatedInput.tolerance,
      distance: calculatedInput.distance,
      elevation: calculatedInput.elevation,
      comparisonId,
      jokeId,
    });
    const text = `Mon objectif trail : ${estimate.carbsPerHour} g de glucides par heure, soit ${estimate.totalCarbs} g sur ${calculatedInput.distance} km. Et toi ?`;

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

  const controlsDisabled = status === "calculating";
  const equivalents = estimate ? getCarbEquivalents(estimate.totalCarbs) : [];

  return (
    <div className={isEmbed ? "grid min-w-0 gap-4 md:grid-cols-2" : "grid min-w-0 gap-6 lg:grid-cols-[1fr_1fr]"}>
      {/* Both cards stretch to the taller one; the sliders spread out so the button stays at the bottom. */}
      <Card className="flex min-w-0 flex-col">
        <CardContent className={`flex flex-1 flex-col justify-between ${isEmbed ? "gap-6 pb-5 pt-5" : "gap-7 pb-7 pt-7"}`}>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Ta course</p>
            <ToolPresetGrid
              presets={CARB_CALCULATOR_PRESETS}
              activeId={activePresetId}
              disabled={controlsDisabled}
              onSelect={applyPreset}
            />
          </div>

          <div className="space-y-2">
            <SliderField
              label="Durée prévue"
              output={formatDurationHours(duration)}
              valueText={formatDurationHours(duration)}
              {...CARB_CALCULATOR_LIMITS.duration}
              value={duration}
              disabled={controlsDisabled}
              onChange={(next) => {
                setDuration(next);
                onSliderChange();
              }}
              legend={
                <span className="flex justify-between text-xs font-normal text-muted-foreground">
                  <span>30 min</span>
                  <span>30 h</span>
                </span>
              }
            />
            {isEmbed ? null : (
              <Link
                href={TRAIL_TIME_CALCULATOR_PATH as Route}
                onClick={() => {
                  handOverToolCourse({ distanceKm: distance, elevationGainM: elevation, race: null });
                  trackToolCtaClicked({ tool: "carbs", target: "trail_time_calculator" });
                }}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline"
              >
                Tu ne connais pas ton temps ? Calcule-le
              </Link>
            )}
          </div>

          <SliderField
            label="Distance"
            output={`${distance} km`}
            valueText={`${distance} kilomètres`}
            {...CARB_CALCULATOR_LIMITS.distance}
            value={distance}
            disabled={controlsDisabled}
            onChange={(next) => {
              setDistance(next);
              onSliderChange();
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
            {...CARB_CALCULATOR_LIMITS.elevation}
            value={elevation}
            disabled={controlsDisabled}
            onChange={(next) => {
              setElevation(next);
              onSliderChange();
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
            {...CARB_CALCULATOR_LIMITS.tolerance}
            value={digestiveTolerance}
            disabled={controlsDisabled}
            stackedOutput
            onChange={(next) => {
              setDigestiveTolerance(next);
              resetResult();
            }}
            legend={
              <span className="grid grid-cols-3 gap-2 text-xs font-normal leading-tight text-muted-foreground">
                <span>Nausées fréquentes</span>
                <span className="text-center">Plutôt à l’aise</span>
                <span className="text-right">Très facile</span>
              </span>
            }
          />

          <Button
            type="button"
            disabled={controlsDisabled}
            aria-busy={controlsDisabled}
            onClick={handleCalculate}
            className="h-12 w-full px-5"
          >
            <span className={`inline-flex ${controlsDisabled ? "motion-safe:animate-bounce" : ""}`}>
              <RunnerIcon className="h-5 w-5" />
            </span>
            {controlsDisabled ? "Calcul en cours…" : "Calculer mon apport"}
          </Button>
        </CardContent>
      </Card>

      <Card className="flex min-w-0 flex-col border-brand-border bg-brand-surface/50">
        <CardContent className={`flex min-h-72 flex-1 flex-col justify-center ${isEmbed ? "space-y-5 pb-5 pt-5" : "space-y-6 pb-7 pt-7"}`}>
          {status !== "ready" || !estimate || !joke || !calculatedInput ? (
            <ToolResultWaiting
              isCalculating={status === "calculating"}
              eyebrow="À toi de jouer"
              title="Choisis ta course, puis lance le calcul."
              description={
                isEmbed
                  ? "Le résultat reste caché jusque-là."
                  : "Le résultat et le petit mot du jour restent cachés jusque-là."
              }
            />
          ) : (
            <div
              ref={resultRef}
              tabIndex={-1}
              className={`min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${isEmbed ? "space-y-5" : "space-y-6"}`}
              aria-live="polite"
            >
              <div className="space-y-2 text-center">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Ton point de départ</p>
                {estimate.carbsPerHour > 0 ? (
                  <>
                    <CarbGauge
                      carbsPerHour={estimate.carbsPerHour}
                      rangeMin={estimate.rangeMin}
                      rangeMax={estimate.rangeMax}
                    />
                    <p className="text-sm text-muted-foreground">
                      Repère pour {formatDurationHours(calculatedInput.duration)} d’effort : {estimate.rangeMin} à{" "}
                      {estimate.rangeMax} g/h
                    </p>
                  </>
                ) : (
                  <div className="space-y-2 py-4">
                    <p className="text-4xl font-bold text-foreground">0 g/h</p>
                    <p className="text-sm text-muted-foreground">
                      Sous 45 minutes, pas besoin de manger : un bon petit-déjeuner et de l’eau suffisent.
                    </p>
                  </div>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-center">
                <div className="min-w-0">
                  <dt className="text-sm text-muted-foreground">Total estimé</dt>
                  <dd className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{estimate.totalCarbs} g</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-sm text-muted-foreground">Allure moyenne</dt>
                  <dd className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                    {getAverageSpeed(calculatedInput.distance, calculatedInput.duration).toFixed(1).replace(".", ",")} km/h
                  </dd>
                </div>
              </dl>

              {/* The widget framed on third-party sites stays sober: no joke there. */}
              {isEmbed ? null : (
                <aside className="min-w-0 space-y-2 rounded-xl border border-brand-border bg-card p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Le mot du jour</p>
                  <p className="text-base font-semibold leading-6 text-brand sm:text-lg">{joke.text}</p>
                </aside>
              )}

              {brandCatalog && estimate.totalCarbs > 0 ? (
                <BrandMix catalog={brandCatalog} totalCarbs={estimate.totalCarbs} />
              ) : equivalents.length > 0 ? (
                <p className="text-sm leading-6 text-muted-foreground">
                  <span className="font-semibold text-foreground">Ce que ça représente :</span>{" "}
                  {equivalents
                    .map((equivalent) => `${formatCount(equivalent.count)} ${equivalent.label} de ${equivalent.carbsGrams} g`)
                    .join(", ou ")}{" "}
                  de glucides.
                </p>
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
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
