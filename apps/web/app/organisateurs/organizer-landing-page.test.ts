import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const source = readSource("app/organisateurs/organizer-landing-page.tsx");
const mockupSource = readSource("components/landing/RaceBookPhoneMockup.tsx");
const demoViewsSource = readSource("components/landing/livret-demo-views.ts");

describe("organizer landing TST discovery", () => {
  it("renders published RaceBook proof with explicitly estimated readers", () => {
    expect(source).toContain("Ils l’ont utilisé en course");
    expect(source).toContain("Usage mesuré");
    expect(source).toContain("lecteurs uniques estimés");
    expect(source).toContain("socialProofs.map");
    expect(source).toContain("featuredProof.uniqueReaders");
  });

  it("leads the social proof with the race logo and testimonial, and counts the measured figures up from real data", () => {
    expect(source).toContain('id="preuve-sociale"');
    expect(source).toContain('href="#preuve-sociale"');
    expect(source).toContain("<ProofLogo proof={featuredProof}");
    expect(source).toContain("<ProofLogo proof={proof}");
    expect(source).toContain("<CountUp value={proof.uniqueReaders} format={formatCount} />");
    expect(source).toContain("<CountUp value={proof.totalOpens} format={formatCount} />");
    expect(source).toContain("Statistiques agrégées, hors comptes internes et de test.");
  });

  it("keeps the hero demo on-page and the production Android CTA in the full demo", () => {
    expect(source).toContain("ANDROID_APP_STORE_URL");
    expect(readSource("lib/app-store.ts")).toContain("https://play.google.com/store/apps/details?id=com.paceyourself.app");
    expect(source).toContain('href="#exemple-tst"');
    expect(source).toContain("Voir la démo du Livret");
    expect(source).toContain("Télécharger l’app et voir TST");
    expect(source).toContain("Une seule source d’information pour vos coureurs");
    expect(source).toContain("Livret coureur + Livret supporter");
    expect(source).toContain("Lien web et QR code, sans compte");
  });

  it("uses an optimized, controllable hero video with a static poster", () => {
    expect(source).toContain("<RaceBookPhoneMockup");
    expect(mockupSource).toContain("/landing/organisateurs/racebook-demo.mp4");
    expect(mockupSource).toContain("/landing/organisateurs/racebook-demo-poster.webp");
    expect(mockupSource).toContain("playsInline");
    expect(mockupSource).toContain("Mettre en pause la démonstration");
    expect(mockupSource).toContain('window.matchMedia("(prefers-reduced-motion: reduce)")');
    expect(source).not.toContain("Tout au même endroit");
    expect(source).not.toContain("Consultable sur mobile");
  });

  it("keeps the hero to one promise and one action, with the proof and the booklets told further down", () => {
    const heroEnd = source.indexOf("{/* 2.");
    const hero = source.slice(source.indexOf("{/* 1. Hero"), heroEnd);
    expect(hero).toContain('primaryCta("hero", "Créer mon Livret coureur")');
    expect(hero).toContain("<RaceBookPhoneMockup");
    expect(hero).not.toContain("livretProducts");
    expect(hero).not.toContain("quoteText");
    expect(source.indexOf('id="preuve-sociale"')).toBeGreaterThan(heroEnd);
  });

  it("puts the primary hero CTA right under the subtitle, before the proof link", () => {
    const cta = source.indexOf('primaryCta("hero", "Créer mon Livret coureur")');
    expect(cta).toBeGreaterThan(source.indexOf("Publiez vos informations une fois"));
    expect(cta).toBeLessThan(source.indexOf('href="#preuve-sociale"'));
  });

  it("tells the demo as a scroll story on the real TST screens instead of tabs", () => {
    expect(source).toContain("<PhoneStory views={livretDemoViews} />");
    expect(source).not.toContain('role="tablist"');
    for (const image of ["tst-course-ravitos.jpeg", "tst-dossards.jpeg", "tst-materiel.jpeg", "tst-acces.jpeg"]) {
      expect(demoViewsSource).toContain(`/landing/organisateurs/${image}`);
    }
  });

  it("shows the scattered sources and the booklet content in server-rendered markup", () => {
    expect(source).toContain("pm-pin pm-converge");
    expect(source).toContain("scatteredSources.map");
    expect(source).toContain("runnerInformation.map");
    expect(source).toContain("Pace Yourself ne remplace pas votre site, vos emails ou vos réseaux sociaux.");
  });

  it("labels the notification samples as examples", () => {
    expect(source).toContain("notificationExamples.map");
    expect(source).toContain("<span>Exemple</span>");
    expect(source).toContain("Exemples de notifications envoyées aux coureurs");
  });

  it("offers both stores in the app download CTAs", () => {
    expect(source).toContain("PUBLIC_IOS_APP_STORE_URL");
    expect(source).toContain("ANDROID_APP_STORE_URL");
    expect(source).toContain("Télécharger sur {store.name}");
    expect(source).toContain('name: "App Store"');
    expect(source).toContain('name: "Google Play"');
  });

  it("compares the offers in one table with a check per included feature", () => {
    expect(source).toContain("<table");
    expect(source).toContain("Comparatif des offres Essentiel, Complet et Signature");
    expect(source).toContain("offerComparison.map");
    expect(source).toContain("isIncludedIn(feature.from, offer.tier)");
    expect(source).toContain('<span className="sr-only">Inclus</span>');
    expect(source).toContain('<span className="sr-only">Non inclus</span>');
    expect(source).not.toContain("offer.features.map");
  });

  it("gives every pricing card a CTA, flags Complet as recommended and avoids jargon", () => {
    expect(source).toContain("ORGANIZER_TIER_PRICE_EUR.essential");
    expect(source).toContain("ORGANIZER_TIER_PRICE_EUR.complete");
    expect(source).toContain("ORGANIZER_TIER_PRICE_EUR.signature");
    expect(source).toContain("Prix HT par édition, sans abonnement");
    expect(source).toContain("Recommandé");
    expect(source).not.toContain("le plus choisi");
    expect(source).toContain("Parler de Signature");
    expect(source).toContain('href="#demande-demo"');
    expect(source).toContain("Livret coureur et Livret supporter, l’essentiel");
    expect(source).toContain("Vagues de départ (SAS) et barrières horaires");
    expect(source).toContain("Partenaires et statistiques de clics");
    expect(source).toContain("\"Rapport partenaires\"");
    expect(source).not.toContain("SAS et barrières");
    expect(source).not.toContain("Sponsors et clics");
  });

  it("keeps the acquisition event and its placements", () => {
    expect(source).toContain('trackGoogleAnalyticsEvent("organizer_landing_cta_clicked"');
    for (const placement of ["hero", "demo", "final", "pricing"]) {
      expect(source).toContain(`"${placement}"`);
    }
    expect(source).toContain("href={creationHref as Route}");
  });

  it("explains the complete path to the Trail TST Livret coureur", () => {
    expect(source).toContain("Dans l’onglet Courses, utilisez la recherche et ouvrez la fiche Trail TST.");
    expect(source).toContain("Choisissez l’un des trois formats");
    expect(source).toContain("appuyez sur « Livret coureur »");
  });

  it("uses design tokens only: no dark: utilities and no raw emerald or slate colours", () => {
    for (const file of [source, mockupSource]) {
      expect(file).not.toMatch(/\bdark:/);
      expect(file).not.toMatch(/\b(emerald|slate)-\d/);
    }
  });
});
