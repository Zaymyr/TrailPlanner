"use client";

import { colors } from "@pace-yourself/design-system/tokens";
import { useCallback, useRef, type CSSProperties } from "react";

import { ScrollScene } from "../motion/ScrollScene";
import type { HomeLandingCopy } from "./home-copy";
import { Kicker } from "./TrailMarks";

type PlanProfileSceneProps = {
  copy: HomeLandingCopy["runner"];
};

/** Illustrative course profile (not a real race); the three aid stations sit on path vertices. */
const PROFILE_LINE =
  "M0 330 C40 322 70 300 110 270 S180 200 220 190 S290 240 330 235 S400 150 450 110 S520 90 560 130 S620 230 670 240 S740 180 790 140 S860 120 900 190 S960 300 1000 315";
const PROFILE_AREA = `${PROFILE_LINE} L1000 420 L0 420 Z`;
const STATION_POINTS = [
  { x: 220, y: 190 },
  { x: 450, y: 110 },
  { x: 790, y: 140 },
] as const;
/** SVG paint comes from the shared tokens: the line and area in olive, the runner and finish in amber. */
const LINE_COLOR = colors.accent.olive;
const RUNNER_COLOR = colors.accent.amber;
const INK_COLOR = colors.text.inverse;
const PANEL_COLOR = colors.brand.forestDark;

/** Share of each gauge bar that the illustrative total fills. */
const GAUGE_FILL = [0.62, 0.58, 0.55];

/** Matches --q in motion.css: the share of the profile already drawn. */
const drawnShare = (progress: number) => Math.min(1, Math.max(0, (progress - 0.04) / 0.82));

/**
 * Pinned scene of /coureurs: the course profile draws itself with the scroll, a runner dot follows
 * the line, and each aid station reveals its passage time and what to take there. Without JS or
 * with reduced motion the full profile, the three stations and the gauges are simply shown.
 */
export function PlanProfileScene({ copy }: PlanProfileSceneProps) {
  const lineRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const thresholdsRef = useRef<number[] | null>(null);

  const handleProgress = useCallback((progress: number, scene: HTMLElement) => {
    const line = lineRef.current;
    if (!line) return;
    const total = line.getTotalLength();
    if (!thresholdsRef.current) {
      // The path only moves rightwards, so the length at which it reaches a station is found by bisection.
      thresholdsRef.current = STATION_POINTS.map((station) => {
        let low = 0;
        let high = total;
        for (let i = 0; i < 24; i += 1) {
          const middle = (low + high) / 2;
          if (line.getPointAtLength(middle).x < station.x) low = middle;
          else high = middle;
        }
        return high / total;
      });
    }
    const share = drawnShare(progress);
    const point = line.getPointAtLength(share * total);
    dotRef.current?.setAttribute("cx", point.x.toFixed(1));
    dotRef.current?.setAttribute("cy", point.y.toFixed(1));
    const thresholds = thresholdsRef.current;
    scene.querySelectorAll<HTMLElement | SVGElement>("[data-station]").forEach((element) => {
      const index = Number(element.dataset.station);
      const threshold = index >= thresholds.length ? 0.995 : thresholds[index];
      element.dataset.on = String(share >= threshold);
    });
  }, []);

  return (
    <ScrollScene
      as="section"
      className="pm-pin pm-profile"
      style={{ "--pin-h": "320svh" } as CSSProperties}
      onProgress={handleProgress}
      aria-labelledby="plan-scene-title"
    >
      <div className="pm-pin-inner rounded-3xl bg-pace-brand-forestDark text-pace-text-inverse">
        <div className="mx-auto grid min-h-full w-full max-w-7xl content-center gap-3 px-5 pb-[4.5rem] pt-5 sm:gap-6 sm:px-10 sm:pb-10 sm:pt-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)] lg:items-center lg:gap-14">
          <div className="space-y-3 sm:space-y-4">
            <Kicker tone="inverse">{copy.planKicker}</Kicker>
            <h2 id="plan-scene-title" className="text-2xl font-semibold leading-tight tracking-tight sm:text-5xl">
              {copy.planTitle}
            </h2>
            <p className="max-w-md text-sm leading-6 text-pace-text-inverse/75 sm:text-lg sm:leading-7 [@media(max-height:700px)_and_(max-width:639px)]:hidden">{copy.planIntro}</p>
            <ul className="grid grid-cols-3 gap-2 pt-2 lg:grid-cols-1 lg:gap-3">
              {copy.planGauges.map((gauge, index) => (
                <li key={gauge.label} className="rounded-xl bg-white/[0.07] p-2.5 sm:p-3.5">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-pace-text-inverse/70 sm:text-sm">
                    <span>{gauge.label}</span>
                    <span className="font-mono text-sm font-semibold text-pace-text-inverse sm:text-lg">{gauge.value}</span>
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15" role="presentation">
                    <div className="pm-gauge-fill h-full rounded-full bg-pace-accent-olive" style={{ width: `${GAUGE_FILL[index] * 100}%` }} />
                  </div>
                  <p className="mt-1.5 hidden text-xs text-pace-text-inverse/60 sm:block">{gauge.target}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <svg viewBox="0 0 1000 420" role="img" aria-label={copy.planTitle} className="block h-auto max-h-[42svh] w-full overflow-visible">
              <defs>
                <linearGradient id="plan-profile-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={LINE_COLOR} stopOpacity="0.28" />
                  <stop offset="1" stopColor={LINE_COLOR} stopOpacity="0" />
                </linearGradient>
              </defs>
              <g stroke={INK_COLOR} strokeOpacity={0.1} strokeWidth={1}>
                <path d="M0 100 H1000 M0 205 H1000 M0 310 H1000" fill="none" strokeDasharray="2 8" />
              </g>
              <path d={PROFILE_AREA} fill="url(#plan-profile-area)" className="pm-profile-area" />
              <path d={PROFILE_LINE} fill="none" stroke={INK_COLOR} strokeOpacity={0.16} strokeWidth={3} strokeDasharray="1 9" strokeLinecap="round" />
              <path
                ref={lineRef}
                d={PROFILE_LINE}
                pathLength={1}
                fill="none"
                stroke={LINE_COLOR}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pm-profile-line"
              />
              <g>
                <circle cx={0} cy={330} r={9} fill={INK_COLOR} />
                <text x={0} y={372} fill={INK_COLOR} fillOpacity={0.75} fontSize={22} fontWeight={600}>{copy.planStart}</text>
              </g>
              <g data-station={STATION_POINTS.length} className="pm-station-dot">
                <circle cx={1000} cy={315} r={11} fill={RUNNER_COLOR} stroke={INK_COLOR} strokeWidth={3} />
                <text x={1000} y={372} textAnchor="end" fill={INK_COLOR} fillOpacity={0.75} fontSize={22} fontWeight={600}>{copy.planFinish}</text>
              </g>
              {STATION_POINTS.map((station, index) => (
                <g key={station.x} data-station={index} className="pm-station-dot">
                  <line x1={station.x} y1={station.y + 14} x2={station.x} y2={400} stroke={INK_COLOR} strokeOpacity={0.28} strokeWidth={2} strokeDasharray="3 7" />
                  <circle cx={station.x} cy={station.y} r={13} fill={PANEL_COLOR} stroke={INK_COLOR} strokeWidth={4} />
                  <text x={station.x} y={station.y - 26} textAnchor="middle" fill={INK_COLOR} fontSize={22} fontWeight={700}>
                    {copy.planStations[index]?.km}
                  </text>
                </g>
              ))}
              <circle ref={dotRef} cx={0} cy={330} r={9} fill={RUNNER_COLOR} stroke={INK_COLOR} strokeWidth={3} className="pm-runner-dot" />
            </svg>

            <ol className="grid grid-cols-3 gap-2 sm:gap-4">
              {copy.planStations.map((station, index) => (
                <li
                  key={station.name}
                  data-station={index}
                  className="pm-station rounded-xl border border-pace-trail-ticketBorder bg-pace-trail-ticket p-2.5 text-pace-text-primary sm:p-4"
                >
                  <p className="text-[0.7rem] font-semibold text-pace-trail-ticketInk sm:text-sm">
                    {station.name} · {station.km}
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold sm:text-2xl">{station.time}</p>
                  <p className="mt-1 text-[0.7rem] leading-4 sm:text-sm sm:leading-5">{station.intake}</p>
                </li>
              ))}
            </ol>
            <p className="text-xs leading-5 text-pace-text-inverse/60">{copy.planNote}</p>
          </div>
        </div>
      </div>
    </ScrollScene>
  );
}
