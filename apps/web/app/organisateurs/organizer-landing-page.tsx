"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties, type SVGProps } from "react";
import type { Route } from "next";

import { trackGoogleAnalyticsEvent } from "../../lib/google-analytics";
import {
  buildOrganizerCreationHref,
  extractOrganizerAttribution,
  type OrganizerAttribution,
} from "../../lib/organizer-acquisition";
import { ANDROID_APP_STORE_URL, PUBLIC_IOS_APP_STORE_URL } from "../../lib/app-store";
import { ORGANIZER_TIER_PRICE_EUR } from "../../lib/organizer-modules";
import type { OrganizerSocialProof } from "../../lib/organizer-social-proof";
import { livretDemoViews } from "../../components/landing/livret-demo-views";
import { PhoneStory } from "../../components/landing/PhoneStory";
import { formatProofCount as formatCount, ProofLogo } from "../../components/landing/ProofLogo";
import { RaceBookPhoneMockup } from "../../components/landing/RaceBookPhoneMockup";
import { SupporterPreviewCard } from "../../components/landing/SupporterPreviewCard";
import { Kicker, RidgeDivider, TopoBackdrop } from "../../components/landing/TrailMarks";
import { CountUp } from "../../components/motion/CountUp";
import { Reveal } from "../../components/motion/Reveal";
import { ScrollScene } from "../../components/motion/ScrollScene";
import { OrganizerDemoRequestForm } from "./organizer-demo-request-form";

type OrganizerLandingPageProps = {
  socialProofs: OrganizerSocialProof[];
};

const PLAY_STORE_URL = ANDROID_APP_STORE_URL;
const APP_STORE_URL = PUBLIC_IOS_APP_STORE_URL;
const formatPriceEur = (value: number) => `${value} €`;

const livretProducts = [
  {
    key: "coureur",
    eyebrow: "Pour vos coureurs",
    name: "Livret coureur",
    features: ["Parcours, GPX et ravitos", "Horaires, dossards et matériel", "Accès, parkings et navettes"],
    access: "Dans l’app Pace Yourself",
    href: "/livret-coureur",
  },
  {
    key: "supporter",
    eyebrow: "Pour leurs proches",
    name: "Livret supporter",
    features: ["Programme jour par jour", "Points de suivi et d’encouragement", "Accès, séjour et infos pratiques"],
    access: "Lien web et QR code, sans compte",
    href: "/livret-supporter",
  },
] as const;

const runnerInformation = [
  "Parcours et traces GPX",
  "Horaires de départ",
  "Retrait des dossards",
  "Ravitaillements",
  "Matériel obligatoire",
  "Barrières horaires",
  "Parkings et navettes",
  "Consignes importantes",
];

/** Scattered sources and where each one starts around the booklet in the convergence scene. */
const scatteredSources = [
  { label: "Site internet", x: "max(-30vw, -430px)", y: "-17svh", r: "-7deg" },
  { label: "Règlement PDF", x: "2vw", y: "-24svh", r: "4deg" },
  { label: "Réseaux sociaux", x: "min(30vw, 430px)", y: "-15svh", r: "8deg" },
  { label: "Emails", x: "max(-31vw, -450px)", y: "13svh", r: "6deg" },
  { label: "Roadbook", x: "-3vw", y: "24svh", r: "-5deg" },
  { label: "Messages de dernière minute", x: "min(28vw, 420px)", y: "15svh", r: "-6deg" },
] as const;

const setupSteps = [
  { number: "01", title: "Créez votre événement", description: "Renseignez son nom, ses dates, son lieu et ses différents formats." },
  { number: "02", title: "Ajoutez les informations utiles", description: "Complétez parcours, horaires, ravitaillements, matériel et logistique à partir de vos contenus existants." },
  { number: "03", title: "Publiez vos deux livrets", description: "Après validation, vos coureurs retrouvent le Livret coureur dans Pace Yourself et vous partagez le Livret supporter par lien ou QR code." },
];

const tstDiscoverySteps = [
  {
    number: "01",
    title: "Téléchargez Pace Yourself",
    description: "Installez gratuitement l’application depuis l’App Store ou Google Play, puis ouvrez-la.",
  },
  {
    number: "02",
    title: "Recherchez Trail TST",
    description: "Dans l’onglet Courses, utilisez la recherche et ouvrez la fiche Trail TST.",
  },
  {
    number: "03",
    title: "Ouvrez son Livret coureur",
    description: "Choisissez l’un des trois formats, puis appuyez sur « Livret coureur » pour parcourir toutes les informations.",
  },
] as const;

/** Illustrative notifications: examples of what an organizer can send, not real messages. */
const notificationExamples = [
  { topic: "Horaire", message: "Le départ du 42 km est avancé à 7 h 30." },
  { topic: "Parking", message: "Le parking P1 est complet, suivez le fléchage vers P2." },
  { topic: "Matériel", message: "La veste imperméable devient obligatoire ce dimanche." },
] as const;

type OfferTier = "essential" | "complete" | "signature";

const OFFER_TIER_RANK: Record<OfferTier, number> = { essential: 1, complete: 2, signature: 3 };

const organizerOffers = [
  {
    tier: "essential",
    name: "Essentiel",
    price: formatPriceEur(ORGANIZER_TIER_PRICE_EUR.essential),
    description: "Livret coureur et Livret supporter, l’essentiel",
    recommended: false,
    cta: { label: "Créer mon Livret coureur", kind: "create" },
  },
  {
    tier: "complete",
    name: "Complet",
    price: formatPriceEur(ORGANIZER_TIER_PRICE_EUR.complete),
    description: "La logistique avancée",
    recommended: true,
    cta: { label: "Créer mon Livret coureur", kind: "create" },
  },
  {
    tier: "signature",
    name: "Signature",
    price: formatPriceEur(ORGANIZER_TIER_PRICE_EUR.signature),
    description: "L’expérience personnalisée",
    recommended: false,
    cta: { label: "Parler de Signature", kind: "talk" },
  },
] as const;

/** Comparison rows: each feature is included from its tier upward. */
const offerComparison = [
  {
    group: "Les deux livrets",
    features: [
      { label: "Livret coureur et Livret supporter", from: "essential" },
      { label: "Course et GPX", from: "essential" },
      { label: "Matériel et dossard", from: "essential" },
      { label: "Accès principal et ravitos simples", from: "essential" },
    ],
  },
  {
    group: "Logistique avancée",
    features: [
      { label: "Vagues de départ (SAS) et barrières horaires", from: "complete" },
      { label: "Services et navettes", from: "complete" },
      { label: "Podiums et notifications", from: "complete" },
    ],
  },
  {
    group: "Expérience personnalisée",
    features: [
      { label: "Relais et produits officiels", from: "signature" },
      { label: "Partenaires et statistiques de clics", from: "signature" },
      { label: "Rapport partenaires", from: "signature" },
      { label: "Identité visuelle et import assisté", from: "signature" },
    ],
  },
] as const;

const isIncludedIn = (from: OfferTier, tier: OfferTier) => OFFER_TIER_RANK[tier] >= OFFER_TIER_RANK[from];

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

export function OrganizerLandingPage({ socialProofs }: OrganizerLandingPageProps) {
  // Read in the browser so the page itself can be prerendered and cached.
  const [attribution, setAttribution] = useState<OrganizerAttribution>({});
  useEffect(() => {
    setAttribution(extractOrganizerAttribution(new URLSearchParams(window.location.search)));
  }, []);
  const creationHref = useMemo(() => buildOrganizerCreationHref(attribution), [attribution]);
  const featuredProof = socialProofs[0] ?? null;

  const trackCta = (kind: "primary" | "secondary", placement: "hero" | "demo" | "final" | "pricing", destination: string) => {
    trackGoogleAnalyticsEvent("organizer_landing_cta_clicked", {
      event_category: "organizer_acquisition",
      cta_kind: kind,
      placement,
      destination,
      ...attribution,
    });
  };

  const primaryCta = (placement: "hero" | "demo" | "final" | "pricing", label: string, className = "", tone: "brand" | "inverse" = "brand") => (
    <Link
      href={creationHref as Route}
      onClick={() => trackCta("primary", placement, "/organizers")}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 py-3 text-center text-sm font-semibold transition hover:-translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${tone === "inverse" ? "bg-pace-accent-olive text-pace-brand-forestDark hover:bg-card" : "bg-brand text-brand-foreground shadow-lg shadow-[rgba(45,80,22,0.18)] hover:bg-brand-light"} ${className}`}
    >
      {label}
      <ArrowIcon className="h-4 w-4" />
    </Link>
  );

  const appCta = (placement: "hero" | "demo" | "final", label = "Télécharger l’app et voir TST") => (
    <div className="flex flex-col gap-2 sm:flex-row">
      {[
        { name: "App Store", url: APP_STORE_URL },
        { name: "Google Play", url: PLAY_STORE_URL },
      ].map((store) => (
        <a
          key={store.name}
          href={store.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => trackCta("secondary", placement, store.url)}
          aria-label={`${label} sur ${store.name}`}
          className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border bg-card px-5 py-3 text-center text-sm font-semibold text-foreground transition hover:border-brand-border hover:bg-brand-surface hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Télécharger sur {store.name}
        </a>
      ))}
    </div>
  );

  const signatureCta = () => (
    <a
      href="#demande-demo"
      onClick={() => trackCta("secondary", "pricing", "#demande-demo")}
      className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-brand-border bg-card px-5 py-3 text-center text-sm font-semibold text-brand transition hover:bg-brand-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      Parler de Signature
    </a>
  );

  const demoCta = () => (
    <a
      href="#exemple-tst"
      onClick={() => trackCta("secondary", "hero", "#exemple-tst")}
      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card/90 px-5 py-3 text-center text-sm font-semibold text-foreground transition hover:border-brand-border hover:bg-brand-surface hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      Voir la démo du Livret
      <ArrowIcon className="h-4 w-4 rotate-90" />
    </a>
  );

  return (
    <div className="-mx-4 space-y-16 overflow-x-clip px-4 pb-10 sm:-mx-6 sm:space-y-24 sm:px-6 sm:pb-14 lg:space-y-28 lg:pb-16">
      {/* 1. Hero: one promise, one action, the phone. Everything else is told further down the page. */}
      <ScrollScene
        as="section"
        range="view"
        className="relative overflow-hidden rounded-3xl border border-brand-border bg-gradient-to-br from-brand-surface via-card to-muted shadow-[0_28px_80px_rgba(45,80,22,0.14)]"
      >
        <TopoBackdrop className="pm-parallax pointer-events-none absolute inset-0 h-[120%] w-full" />
        <div className="relative grid items-center gap-8 p-5 sm:p-8 lg:min-h-[min(78svh,760px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(250px,0.7fr)] lg:gap-12 lg:p-12 xl:p-16">
          <div className="space-y-5 lg:space-y-7">
            <Kicker className="pm-enter">Livret coureur + Livret supporter</Kicker>
            <h1
              className="pm-enter max-w-3xl text-[2.1rem] font-semibold leading-[1.04] tracking-[-0.035em] text-foreground sm:text-5xl lg:text-[clamp(2.9rem,4.5vw,4.4rem)]"
              style={enterDelay(80)}
            >
              Une seule source d’information pour vos coureurs et leurs proches.
            </h1>
            <p className="pm-enter max-w-xl text-base leading-7 text-muted-foreground sm:text-xl sm:leading-8" style={enterDelay(160)}>
              Publiez vos informations une fois : vos coureurs ont leur Livret coureur, leurs familles et amis le Livret supporter pour suivre la course.
            </p>
            <div className="pm-enter flex flex-col gap-3 sm:flex-row" style={enterDelay(240)}>
              {primaryCta("hero", "Créer mon Livret coureur")}
              {demoCta()}
            </div>
            <a
              href="#demande-demo"
              className="pm-enter inline-flex min-h-11 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
              style={enterDelay(300)}
            >
              Besoin d’en parler ? Demander une démo
            </a>
          </div>

          <div className="pm-enter" style={enterDelay(260)}>
            <RaceBookPhoneMockup
              showSupporterCard
              className="mx-auto mb-6 w-full max-w-[230px] sm:max-w-[270px] lg:max-w-[clamp(240px,calc(44svh-40px),300px)] lg:justify-self-end"
            />
          </div>
        </div>

        <div className="relative flex flex-col gap-4 border-t border-brand-border/70 bg-card/60 px-5 py-4 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12 xl:px-16">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-foreground/85" aria-label="Avantages de l’offre">
            {[`Les deux livrets dès ${formatPriceEur(ORGANIZER_TIER_PRICE_EUR.essential)} HT par édition`, "Tous vos formats inclus", "Présence au catalogue gratuite"].map((benefit) => (
              <li key={benefit} className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-brand-foreground">
                  <CheckIcon className="h-3 w-3" />
                </span>
                {benefit}
              </li>
            ))}
          </ul>
          {featuredProof ? (
            <a
              href="#preuve-sociale"
              className="flex items-center gap-3 rounded-xl text-sm text-foreground transition hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ProofLogo proof={featuredProof} className="h-10 w-10" />
              <span>
                <span className="block font-semibold">Ils l’ont utilisé · {featuredProof.eventName}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatCount(featuredProof.uniqueReaders)} lecteurs uniques estimés · {formatCount(featuredProof.totalOpens)} ouvertures
                </span>
              </span>
            </a>
          ) : (
            <p className="text-sm text-muted-foreground">Vos informations existent déjà. Pace Yourself les rend simplement plus faciles à retrouver.</p>
          )}
        </div>
      </ScrollScene>

      {/* 2. The problem and the answer in one pinned scene: scattered sources converge into the booklet. */}
      <ScrollScene as="section" className="pm-pin pm-converge" style={{ "--pin-h": "260svh" } as CSSProperties} aria-labelledby="converge-title">
        <div className="pm-pin-inner rounded-3xl bg-pace-brand-forestDark text-pace-text-inverse">
          <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col items-center justify-center gap-4 px-5 pb-[4.5rem] pt-6 text-center sm:gap-8 sm:pb-12 sm:pt-12">
            <Kicker tone="inverse" className="[@media(max-height:700px)_and_(max-width:639px)]:hidden">Plus simple à retrouver</Kicker>
            <div className="pm-converge-titles space-y-3">
              <h2 id="converge-title" className="pm-converge-before text-[1.7rem] font-semibold leading-tight tracking-tight sm:text-5xl">
                Aujourd’hui, l’essentiel est dispersé entre vos supports.
              </h2>
              <p className="pm-converge-after text-[1.7rem] font-semibold leading-tight tracking-tight text-pace-accent-olive sm:text-5xl">
                Avec le Livret, vos coureurs le trouvent au même endroit.
              </p>
            </div>
            <div className="pm-converge-stage w-full flex-1 space-y-6">
              <ul className="pm-converge-chips flex flex-wrap justify-center gap-2" aria-label="Supports où l’information est dispersée">
                {scatteredSources.map((source) => (
                  <li
                    key={source.label}
                    className="pm-chip w-max max-w-[38vw] rounded-xl bg-pace-surface-cream px-4 py-3 text-center text-sm font-medium leading-5 text-pace-text-primary shadow-lg sm:max-w-none sm:whitespace-nowrap"
                    style={{ "--x": source.x, "--y": source.y, "--r": source.r } as CSSProperties}
                  >
                    {source.label}
                  </li>
                ))}
              </ul>
              <div className="pm-converge-core mx-auto w-full max-w-md rounded-3xl bg-card p-5 text-left text-foreground shadow-2xl sm:max-w-xl sm:p-8">
                <p className="text-sm font-semibold text-brand sm:text-base">Le Livret coureur de votre course</p>
                <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:gap-x-8 sm:gap-y-3.5 sm:text-base" style={{ "--count": runnerInformation.length } as CSSProperties}>
                  {runnerInformation.map((item, index) => (
                    <li key={item} className="pm-core-item flex items-start gap-2 leading-5" style={{ "--i": index } as CSSProperties}>
                      <span className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full bg-brand text-brand-foreground">
                        <CheckIcon className="h-2.5 w-2.5" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="pm-converge-note max-w-2xl text-xs leading-5 text-pace-text-inverse/75 sm:text-sm sm:leading-6">
              Pace Yourself ne remplace pas votre site, vos emails ou vos réseaux sociaux. Il rassemble les informations essentielles dans un format mobile pratique pour les coureurs.
            </p>
          </div>
        </div>
      </ScrollScene>

      {/* 3. The two booklets published from the same information. */}
      <section aria-labelledby="livrets-title" className="space-y-8">
        <Reveal className="max-w-3xl space-y-4">
          <Kicker>Publié une fois, lu des deux côtés</Kicker>
          <h2 id="livrets-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
            Deux livrets, à partir des mêmes informations
          </h2>
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <Reveal as="article" variant="left" className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-9">
            <p className="text-sm font-semibold text-muted-foreground">{livretProducts[0].eyebrow}</p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              <Link href={livretProducts[0].href as Route} className="underline-offset-4 hover:text-brand hover:underline">{livretProducts[0].name}</Link>
            </h3>
            <div className="mt-5 grid flex-1 gap-5 sm:grid-cols-[1fr_0.9fr] sm:items-start">
              <ul className="space-y-3 text-base text-foreground/90">
                {livretProducts[0].features.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-brand" />
                    {feature}
                  </li>
                ))}
              </ul>
              <div className="relative mx-auto aspect-[9/11] w-full max-w-[190px] overflow-hidden rounded-2xl border-4 border-foreground bg-background">
                <Image src={livretDemoViews[0].image} alt={livretDemoViews[0].imageAlt} fill sizes="190px" className="object-cover object-top" />
              </div>
            </div>
            <p className="mt-6 text-sm font-semibold text-brand">{livretProducts[0].access}</p>
          </Reveal>
          <Reveal as="article" variant="right" delay={120} className="flex flex-col rounded-3xl bg-brand p-6 text-brand-foreground shadow-[0_24px_70px_rgba(45,80,22,0.22)] sm:p-9">
            <p className="text-sm font-semibold text-brand-foreground/75">{livretProducts[1].eyebrow}</p>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              <Link href={livretProducts[1].href as Route} className="underline-offset-4 hover:underline">{livretProducts[1].name}</Link>
            </h3>
            <div className="mt-5 grid flex-1 gap-5 sm:grid-cols-[1fr_0.9fr] sm:items-start">
              <ul className="space-y-3 text-base text-brand-foreground/95">
                {livretProducts[1].features.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-pace-accent-olive" />
                    {feature}
                  </li>
                ))}
              </ul>
              <SupporterPreviewCard className="shadow-none" />
            </div>
            <p className="mt-6 text-sm font-semibold text-pace-accent-olive">{livretProducts[1].access}</p>
          </Reveal>
        </div>
      </section>

      <RidgeDivider />

      {/* 4. Real demo: the phone stays pinned and follows the chapter being read. */}
      <section id="exemple-tst" aria-labelledby="demo-title" className="scroll-mt-6 space-y-10">
        <Reveal className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <Kicker>Exemple complet · TST</Kicker>
            <h2 id="demo-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">Voyez concrètement ce que peuvent retrouver vos coureurs</h2>
            <p className="text-base leading-7 text-muted-foreground sm:text-lg">Découvrez les informations réellement publiées dans le Livret coureur de notre course de démonstration.</p>
          </div>
        </Reveal>

        <PhoneStory views={livretDemoViews} />

        <div className="rounded-3xl border border-border bg-card p-5 shadow-[0_18px_45px_rgba(45,80,22,0.08)] sm:p-9">
          <Reveal className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground">Ouvrez-le vous-même dans l’app</h3>
            {appCta("demo", "Télécharger l’app")}
          </Reveal>
          <ol className="mt-6 grid gap-3 sm:gap-4 md:grid-cols-3">
            {tstDiscoverySteps.map((step, index) => (
              <Reveal as="li" key={step.number} delay={index * 110} className="rounded-2xl border border-border bg-muted/40 p-4 sm:p-5">
                <span className="font-mono text-sm font-semibold text-brand">{step.number}</span>
                <h4 className="mt-3 text-lg font-semibold text-foreground">{step.title}</h4>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* 5. Measured proof: the figures count up when they come into view. */}
      {socialProofs.length > 0 ? (
        <section id="preuve-sociale" aria-labelledby="social-proof-title" className="scroll-mt-6 space-y-8">
          <Reveal className="max-w-3xl space-y-4">
            <Kicker>Ils l’ont utilisé en course</Kicker>
            <h2 id="social-proof-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
              Ce qu’en disent les organisateurs
            </h2>
          </Reveal>
          <div className="space-y-5">
            {socialProofs.map((proof) => (
              <Reveal as="article" key={proof.id} className="grid overflow-hidden rounded-3xl border border-border bg-card shadow-[0_24px_70px_rgba(45,80,22,0.12)] lg:grid-cols-[minmax(0,1fr)_300px]">
                <figure className="space-y-6 p-6 sm:p-10">
                  <div className="flex items-center gap-4">
                    <ProofLogo proof={proof} className="h-16 w-16 sm:h-20 sm:w-20" />
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold leading-tight text-foreground">{proof.eventName}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Édition {proof.editionYear}{proof.location ? ` · ${proof.location}` : ""}
                      </p>
                    </div>
                  </div>
                  {proof.quoteText ? (
                    <>
                      <blockquote className="border-l-4 border-brand pl-5 text-xl font-medium leading-relaxed text-foreground sm:text-3xl sm:leading-snug">
                        <p>« {proof.quoteText} »</p>
                      </blockquote>
                      {proof.quoteAuthorName || proof.quoteAuthorRole ? (
                        <figcaption className="pl-6 text-sm text-muted-foreground">
                          {proof.quoteAuthorName ? <strong className="font-semibold text-foreground">{proof.quoteAuthorName}</strong> : null}
                          {proof.quoteAuthorName && proof.quoteAuthorRole ? " · " : null}
                          {proof.quoteAuthorRole}
                        </figcaption>
                      ) : null}
                    </>
                  ) : null}
                </figure>
                <div className="flex flex-col justify-center gap-5 bg-brand p-6 text-brand-foreground sm:p-10">
                  <p className="text-sm font-semibold text-pace-accent-olive">Usage mesuré</p>
                  <dl className="grid grid-cols-2 gap-5 lg:grid-cols-1">
                    <div className="flex flex-col">
                      <dt className="order-2 mt-1 text-sm leading-5 text-brand-foreground/75">lecteurs uniques estimés</dt>
                      <dd className="order-1 text-4xl font-semibold tracking-tight sm:text-5xl"><CountUp value={proof.uniqueReaders} format={formatCount} /></dd>
                    </div>
                    <div className="flex flex-col">
                      <dt className="order-2 mt-1 text-sm leading-5 text-brand-foreground/75">ouvertures du Livret</dt>
                      <dd className="order-1 text-4xl font-semibold tracking-tight sm:text-5xl"><CountUp value={proof.totalOpens} format={formatCount} /></dd>
                    </div>
                  </dl>
                  <p className="text-xs leading-5 text-brand-foreground/65">Statistiques agrégées, hors comptes internes et de test.</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      ) : null}

      {/* 6. Setup: three steps along a trail rail that fills as the section crosses the screen. */}
      <section aria-labelledby="setup-title" className="space-y-10">
        <Reveal className="max-w-3xl space-y-4">
          <Kicker>Une mise en place légère</Kicker>
          <h2 id="setup-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">Vous avez déjà les informations. Il ne reste qu’à les rendre faciles à consulter.</h2>
        </Reveal>
        <ScrollScene range="view" className="relative">
          <span aria-hidden="true" className="absolute left-0 right-0 top-[19px] hidden border-t-2 border-dotted border-brand-border md:block" />
          <span aria-hidden="true" className="pm-rail-fill absolute left-0 right-0 top-[19px] hidden h-[2px] bg-brand md:block" />
          <ol className="relative grid gap-8 md:grid-cols-3 md:gap-6">
            {setupSteps.map((step, index) => (
              <Reveal as="li" key={step.number} delay={index * 140} className="flex gap-4 md:block">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full border-2 border-brand bg-background font-mono text-sm font-semibold text-brand">
                  {step.number}
                </span>
                <div className="md:mt-6 md:pr-6">
                  <h3 className="text-xl font-semibold text-foreground sm:text-2xl">{step.title}</h3>
                  <p className="mt-2 text-base leading-7 text-muted-foreground">{step.description}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </ScrollScene>
      </section>

      {/* 7. Updates: example notifications slide in one after the other. */}
      <section className="grid gap-8 rounded-3xl border border-brand-border bg-brand-surface p-6 sm:p-10 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-14 lg:p-14">
        <Reveal className="space-y-4">
          <Kicker>Informations importantes</Kicker>
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">Prévenez vos coureurs lorsqu’une information change</h2>
          <p className="text-base leading-7 text-muted-foreground sm:text-lg">Modification de parcours, horaire, parking ou dernière consigne : l’organisation peut publier une information ciblée sans alourdir le Livret coureur.</p>
          <div className="flex flex-wrap gap-2 pt-1 text-xs font-medium text-foreground">
            {["Horaire", "Parcours", "Matériel", "Parking", "Navette", "Consigne"].map((item) => <span key={item} className="rounded-full border border-brand-border bg-card px-3 py-1.5">{item}</span>)}
          </div>
        </Reveal>
        <ul className="space-y-3" aria-label="Exemples de notifications envoyées aux coureurs">
          {notificationExamples.map((notification, index) => (
            <Reveal
              as="li"
              key={notification.topic}
              variant="right"
              delay={index * 180}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_14px_34px_rgba(45,80,22,0.10)]"
            >
              <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-brand text-brand-foreground">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4h4" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="font-semibold text-brand">{notification.topic}</span>
                  <span>Exemple</span>
                </span>
                <span className="mt-1 block text-sm font-medium leading-5 text-foreground">{notification.message}</span>
              </span>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* 8. Offers. */}
      <section aria-labelledby="offers-title" className="space-y-8">
        <Reveal className="max-w-3xl space-y-4">
          <Kicker>Une offre adaptée à chaque course</Kicker>
          <h2 id="offers-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">Activez seulement les sections dont vous avez besoin</h2>
          <p className="text-base leading-7 text-muted-foreground sm:text-lg">Prix HT par édition, sans abonnement, quel que soit le nombre de formats ou de participants. La présence au catalogue reste gratuite.</p>
        </Reveal>
        <Reveal className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <caption className="sr-only">Comparatif des offres Essentiel, Complet et Signature</caption>
            <colgroup>
              <col className="w-[34%]" />
              {organizerOffers.map((offer) => <col key={offer.tier} className={offer.recommended ? "bg-brand-surface/70" : undefined} />)}
            </colgroup>
            <thead>
              <tr className="border-b border-border align-top">
                <th scope="col" className="p-3 sm:p-6">
                  <span className="sr-only">Contenu</span>
                  <span aria-hidden className="hidden text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:block">Ce qui est inclus</span>
                </th>
                {organizerOffers.map((offer) => (
                  <th key={offer.tier} scope="col" className={`px-1.5 py-3 text-center font-normal sm:p-6 ${offer.recommended ? "border-x border-t-4 border-x-brand-border border-t-brand" : ""}`}>
                    {offer.recommended ? (
                      <span className="mb-2 inline-block whitespace-nowrap rounded-full bg-brand px-1.5 py-0.5 text-[9px] font-semibold text-brand-foreground sm:px-2.5 sm:py-1 sm:text-xs">Recommandé</span>
                    ) : null}
                    <span className="block text-[13px] font-semibold text-brand sm:text-base">{offer.name}</span>
                    <span className="mt-1 block whitespace-nowrap text-lg font-semibold tracking-tight text-foreground sm:mt-2 sm:text-4xl">{offer.price}</span>
                    <span className="block whitespace-nowrap text-[10px] text-muted-foreground sm:text-xs">HT / édition</span>
                    <span className="mt-2 hidden text-sm text-muted-foreground sm:block">{offer.description}</span>
                  </th>
                ))}
              </tr>
            </thead>
            {offerComparison.map((section) => (
              <tbody key={section.group}>
                <tr>
                  <th colSpan={organizerOffers.length + 1} scope="colgroup" className="bg-muted/60 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:px-6">
                    {section.group}
                  </th>
                </tr>
                {section.features.map((feature) => (
                  <tr key={feature.label} className="border-t border-border">
                    <th scope="row" className="p-3 text-[13px] font-medium leading-5 sm:text-sm text-foreground sm:px-6 sm:py-4">{feature.label}</th>
                    {organizerOffers.map((offer) => (
                      <td key={offer.tier} className={`px-1.5 py-3 text-center sm:py-4 ${offer.recommended ? "border-x border-brand-border" : ""}`}>
                        {isIncludedIn(feature.from, offer.tier) ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-foreground">
                            <CheckIcon className="h-4 w-4" strokeWidth={2.5} />
                            <span className="sr-only">Inclus</span>
                          </span>
                        ) : (
                          <span className="inline-flex h-7 w-7 items-center justify-center text-muted-foreground/50">
                            <span aria-hidden className="block h-0.5 w-3 rounded-full bg-current" />
                            <span className="sr-only">Non inclus</span>
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
            <tfoot className="hidden lg:table-footer-group">
              <tr className="border-t border-border">
                <td className="p-6" />
                {organizerOffers.map((offer) => (
                  <td key={offer.tier} className={`p-4 lg:p-6 ${offer.recommended ? "border-x border-b-4 border-x-brand-border border-b-brand" : ""}`}>
                    {offer.cta.kind === "create" ? (
                      primaryCta("pricing", offer.cta.label, "w-full")
                    ) : (
                      signatureCta()
                    )}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
          {primaryCta("pricing", "Créer mon Livret coureur", "w-full")}
          {signatureCta()}
        </div>
      </section>

      {/* 9. Personal demo request. */}
      <section id="demande-demo" aria-labelledby="demo-request-title" className="scroll-mt-6 grid gap-6 rounded-3xl border border-brand-border bg-brand-surface p-5 sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12 lg:p-14">
        <Reveal variant="left" className="space-y-4">
          <Kicker>Démo personnalisée</Kicker>
          <h2 id="demo-request-title" className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">Voyez le Livret appliqué à votre course</h2>
          <p className="text-base leading-7 text-muted-foreground sm:text-lg">Laissez votre e-mail et le lien de votre course : nous vous montrons ce que vos coureurs verraient, avec vos informations, et répondons à vos questions.</p>
        </Reveal>
        <Reveal variant="right" delay={120}>
          <OrganizerDemoRequestForm attribution={attribution} />
        </Reveal>
      </section>

      {/* 10. Final call. */}
      <Reveal as="section" variant="scale" className="relative overflow-hidden rounded-3xl bg-pace-brand-forestDark px-5 py-14 text-center text-pace-text-inverse sm:px-10 sm:py-20">
        <TopoBackdrop tone="inverse" className="pointer-events-none absolute inset-0 h-full w-full" />
        <div className="relative mx-auto max-w-3xl space-y-6">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Vos Livrets coureur et supporter peuvent être prêts en quelques minutes</h2>
          <p className="text-base leading-7 text-pace-text-inverse/75 sm:text-lg">Commencez avec les informations que vous possédez déjà, puis complétez votre événement à votre rythme.</p>
          <div className="flex flex-col items-stretch justify-center gap-3 lg:-mx-24 lg:flex-row lg:items-center">
            {primaryCta("final", "Créer le Livret coureur de mon événement", "", "inverse")}
            {appCta("final")}
          </div>
          <a href="#demande-demo" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-pace-text-inverse underline underline-offset-4">
            Ou demander une démo
          </a>
        </div>
      </Reveal>
    </div>
  );
}
