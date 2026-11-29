"use client";

import Link from "next/link";
import type { Route } from "next";
import type { CSSProperties, SVGProps } from "react";

import { FaqSection } from "../../components/landing/FaqSection";
import { HowItWorksSection } from "../../components/landing/HowItWorksSection";
import { livretDemoViews } from "../../components/landing/livret-demo-views";
import { PhoneStory } from "../../components/landing/PhoneStory";
import { PlanProfileScene } from "../../components/landing/PlanProfileScene";
import { RaceBookPhoneMockup } from "../../components/landing/RaceBookPhoneMockup";
import { SupporterPreviewCard } from "../../components/landing/SupporterPreviewCard";
import { Kicker, RidgeDivider, TopoBackdrop } from "../../components/landing/TrailMarks";
import { getHomeLandingCopy } from "../../components/landing/home-copy";
import { Reveal } from "../../components/motion/Reveal";
import { ScrollScene } from "../../components/motion/ScrollScene";
import { ANDROID_APP_STORE_URL, PUBLIC_IOS_APP_STORE_URL } from "../../lib/app-store";
import { useI18n } from "../i18n-provider";

const ArrowIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
  </svg>
);

const CheckIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="m5 12 4 4L19 6" />
  </svg>
);

const enterDelay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const primaryButtonClassName =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 text-center text-sm font-semibold text-brand-foreground shadow-lg shadow-[rgba(45,80,22,0.18)] transition hover:-translate-y-px hover:bg-brand-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const secondaryButtonClassName =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card/90 px-5 py-3 text-center text-sm font-semibold text-foreground transition hover:border-brand-border hover:bg-brand-surface hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const storeButtonClassName =
  "inline-flex min-h-12 items-center justify-center rounded-lg border border-white/25 px-5 py-3 text-center text-sm font-semibold text-pace-text-inverse transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Runner landing page (/coureurs), reached from the "Je suis coureur" door of the home page:
 * the Livret coureur shown on a pinned phone, the personal plan drawn along a course profile,
 * the Livret supporter, then what is free and what unlocks.
 */
export function RunnerLandingPage() {
  const { locale, t } = useI18n();
  const landing = getHomeLandingCopy(locale, t.landing);
  const copy = landing.runner;

  return (
    <div className="-mx-4 space-y-16 overflow-x-clip px-4 pb-10 sm:-mx-6 sm:space-y-24 sm:px-6 sm:pb-14 lg:space-y-28 lg:pb-16">
      {/* 1. Hero */}
      <ScrollScene
        as="section"
        range="view"
        className="relative overflow-hidden rounded-3xl border border-brand-border bg-gradient-to-br from-brand-surface via-card to-muted shadow-[0_28px_80px_rgba(45,80,22,0.14)]"
      >
        <TopoBackdrop className="pm-parallax pointer-events-none absolute inset-0 h-[120%] w-full" />
        <div className="relative grid items-center gap-8 p-5 sm:p-8 lg:min-h-[min(78svh,760px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(250px,0.7fr)] lg:gap-12 lg:p-12 xl:p-16">
          <div className="space-y-5 lg:space-y-7">
            <Kicker className="pm-enter">{copy.kicker}</Kicker>
            <h1
              className="pm-enter max-w-3xl text-[2.1rem] font-semibold leading-[1.04] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[clamp(2.7rem,4.2vw,4.1rem)]"
              style={enterDelay(80)}
            >
              {copy.heading}
            </h1>
            <p className="pm-enter max-w-xl text-base leading-7 text-muted-foreground sm:text-xl sm:leading-8" style={enterDelay(160)}>
              {copy.subheading}
            </p>
            <div className="pm-enter flex flex-col gap-3 sm:flex-row" style={enterDelay(240)}>
              <Link href="/race-planner" className={primaryButtonClassName}>
                {copy.primaryCta}
                <ArrowIcon className="h-4 w-4" />
              </Link>
              <Link href={"/courses" as Route} className={secondaryButtonClassName}>
                {copy.findRaceCta}
              </Link>
            </div>
          </div>
          <div className="pm-enter" style={enterDelay(260)}>
            <RaceBookPhoneMockup className="mx-auto w-full max-w-[230px] sm:max-w-[270px] lg:max-w-[clamp(240px,calc(44svh-40px),300px)] lg:justify-self-end" />
          </div>
        </div>
        <ul className="relative grid gap-x-8 gap-y-3 border-t border-brand-border/70 bg-card/60 px-5 py-5 text-sm leading-6 text-foreground/85 sm:px-8 lg:grid-cols-3 lg:px-12 xl:px-16">
          {landing.hero.bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-brand text-brand-foreground">
                <CheckIcon className="h-3 w-3" />
              </span>
              {bullet}
            </li>
          ))}
        </ul>
      </ScrollScene>

      {/* 2. The Livret coureur on a pinned phone */}
      <section aria-labelledby="runner-livret-title" className="space-y-10">
        <Reveal className="max-w-3xl space-y-4">
          <Kicker>{copy.livretKicker}</Kicker>
          <h2 id="runner-livret-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            {copy.livretTitle}
          </h2>
          <p className="text-base leading-7 text-muted-foreground sm:text-lg">{copy.livretIntro}</p>
        </Reveal>
        <PhoneStory views={livretDemoViews} />
      </section>

      {/* 3. The personal plan drawn along the course */}
      <PlanProfileScene copy={copy} />

      {/* 4. Supporters */}
      <section aria-labelledby="runner-supporter-title" className="grid items-center gap-8 rounded-3xl border border-brand-border bg-brand-surface p-6 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-14 lg:p-14">
        <Reveal variant="left" className="space-y-4">
          <Kicker>{copy.supporterKicker}</Kicker>
          <h2 id="runner-supporter-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            {copy.supporterTitle}
          </h2>
          <p className="max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">{copy.supporterText}</p>
          <Link
            href={"/livret-supporter" as Route}
            className={primaryButtonClassName}
          >
            {copy.supporterCta}
            <ArrowIcon className="h-4 w-4" />
          </Link>
        </Reveal>
        <Reveal variant="right" delay={140}>
          <SupporterPreviewCard className="mx-auto w-full max-w-[280px] rotate-2 shadow-2xl" />
        </Reveal>
      </section>

      {/* 5. Free versus full plan */}
      <section aria-labelledby="runner-price-title" className="space-y-8">
        <Reveal className="max-w-3xl space-y-4">
          <Kicker>{copy.priceKicker}</Kicker>
          <h2 id="runner-price-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            {copy.priceTitle}
          </h2>
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <Reveal as="article" variant="left" className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-9">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{copy.priceFree.title}</h3>
            <p className="mt-3 text-base leading-7 text-muted-foreground sm:text-lg">{copy.priceFree.text}</p>
            <Link href="/race-planner" className={`mt-6 ${primaryButtonClassName}`}>
              {copy.primaryCta}
              <ArrowIcon className="h-4 w-4" />
            </Link>
          </Reveal>
          <Reveal as="article" variant="right" delay={120} className="rounded-3xl border border-brand-border bg-brand-surface p-6 sm:p-9">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{copy.priceFull.title}</h3>
            <p className="mt-3 text-base leading-7 text-muted-foreground sm:text-lg">{copy.priceFull.text}</p>
            <Link href={"/premium" as Route} className={`mt-6 ${secondaryButtonClassName}`}>
              {copy.priceFull.cta}
            </Link>
          </Reveal>
        </div>
      </section>

      <RidgeDivider />

      {/* 6. Recap and questions */}
      <Reveal>
        <HowItWorksSection copy={landing.howItWorks} />
      </Reveal>
      <Reveal>
        <FaqSection faq={landing.faq} />
      </Reveal>

      {/* 7. Final call */}
      <Reveal as="section" variant="scale" className="relative overflow-hidden rounded-3xl bg-pace-brand-forestDark px-5 py-14 text-center text-pace-text-inverse sm:px-10 sm:py-20">
        <TopoBackdrop tone="inverse" className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative mx-auto max-w-3xl space-y-7">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{copy.finalTitle}</h2>
          <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              href="/race-planner"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-pace-accent-olive px-5 py-3 text-sm font-semibold text-pace-brand-forestDark transition hover:-translate-y-px hover:bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {copy.primaryCta}
              <ArrowIcon className="h-4 w-4" />
            </Link>
            <a href={PUBLIC_IOS_APP_STORE_URL} target="_blank" rel="noreferrer" className={storeButtonClassName}>App Store</a>
            <a href={ANDROID_APP_STORE_URL} target="_blank" rel="noreferrer" className={storeButtonClassName}>Google Play</a>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
