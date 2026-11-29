import type { CSSProperties } from "react";

import { ANDROID_APP_STORE_URL, PUBLIC_IOS_APP_STORE_URL } from "../../lib/app-store";
import { ScrollScene } from "../motion/ScrollScene";
import { AudienceDoors } from "./AudienceDoors";
import type { HomeLandingCopy } from "./home-copy";
import { TopoBackdrop } from "./TrailMarks";

type HeroSectionProps = {
  hero: HomeLandingCopy["hero"];
  doors: HomeLandingCopy["doors"];
};

const enterDelay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const storeLinkClassName =
  "font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Hero of the mixed home page: one shared promise, then the trail forks towards the two audiences
 * (runners to /coureurs, organizers to /organisateurs). The fork wipes in on load.
 */
export function HeroSection({ hero, doors }: HeroSectionProps) {
  return (
    <ScrollScene
      as="section"
      range="view"
      className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-b from-card via-card/90 to-brand-surface/70 shadow-[0_24px_70px_rgba(45,80,22,0.10)]"
    >
      <TopoBackdrop className="pm-parallax pointer-events-none absolute inset-0 h-[120%] w-full" />
      <div className="relative px-5 pb-8 pt-12 sm:px-10 sm:pb-10 sm:pt-16 lg:px-16 lg:pt-20">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="pm-enter text-[2.3rem] font-semibold leading-[1.03] tracking-[-0.04em] text-foreground sm:text-6xl lg:text-[clamp(3.4rem,5.3vw,4.9rem)]">
            {hero.heading}
          </h1>
          <p className="pm-enter mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:mt-6 sm:text-xl sm:leading-8" style={enterDelay(140)}>
            {hero.subheading}
          </p>
        </div>

        <div className="relative mx-auto mt-8 max-w-5xl md:mt-4">
          <div className="relative hidden md:block" aria-hidden="true">
            <span className="absolute left-1/2 top-0 -ml-1.5 block h-3 w-3">
              <span className="pm-enter-pop block h-3 w-3 rounded-full bg-pace-accent-amber" style={enterDelay(320)} />
            </span>
            <svg viewBox="0 0 1000 110" preserveAspectRatio="none" focusable="false" className="pm-enter-wipe-down block h-20 w-full lg:h-24" style={enterDelay(420)}>
              <g fill="none" stroke="hsl(var(--brand))" strokeWidth={2.5} strokeLinecap="round">
                <path d="M500 8 V34" vectorEffect="non-scaling-stroke" />
                <path d="M500 34 C500 88 250 46 250 110" vectorEffect="non-scaling-stroke" />
                <path d="M500 34 C500 88 750 46 750 110" vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
          </div>
          <div className="pm-enter" style={enterDelay(260)}>
            <AudienceDoors runner={doors.runner} organizer={doors.organizer} />
          </div>
        </div>

        <p className="pm-enter mx-auto mt-7 max-w-2xl text-center text-sm leading-6 text-muted-foreground" style={enterDelay(420)}>
          {hero.appNote}{" "}
          <a href={PUBLIC_IOS_APP_STORE_URL} target="_blank" rel="noreferrer" className={storeLinkClassName}>App Store</a>
          {" · "}
          <a href={ANDROID_APP_STORE_URL} target="_blank" rel="noreferrer" className={storeLinkClassName}>Google Play</a>
        </p>
      </div>
    </ScrollScene>
  );
}
