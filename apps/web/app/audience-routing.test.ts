import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("runner and organizer routing", () => {
  it("forks the homepage hero towards one landing page per audience", () => {
    const hero = readSource("components/landing/HeroSection.tsx");
    const doors = readSource("components/landing/AudienceDoors.tsx");

    expect(hero).toContain("<AudienceDoors runner={doors.runner} organizer={doors.organizer} />");
    expect(doors).toContain('href: "/coureurs"');
    expect(doors).toContain('href: "/organisateurs"');
    expect(doors.indexOf('href: "/organisateurs"')).toBeGreaterThan(doors.indexOf('href: "/coureurs"'));
    expect(doors).not.toContain("sm:hidden");

    const copy = readSource("components/landing/home-copy.ts");
    expect(copy).toContain("Je suis coureur");
    expect(copy).toContain("Je suis organisateur");
  });

  it("repeats the two doors with their points at the end of the home page", () => {
    const page = readSource("app/landing-page.tsx");

    expect(page).toContain("<HeroSection hero={landing.hero} doors={landing.doors} />");
    expect(page).toContain("<AudienceDoors runner={landing.doors.runner} organizer={landing.doors.organizer} detailed />");
    expect(page.indexOf("<PublishFlowScene")).toBeLessThan(page.indexOf("detailed />"));
  });

  it("sends runners from their landing page to the planner and the race catalog", () => {
    const source = readSource("app/coureurs/runner-landing-page.tsx");

    expect(source).toContain('href="/race-planner"');
    expect(source).toContain('href={"/courses" as Route}');
    expect(source).toContain("<RaceBookPhoneMockup");
    expect(source).toContain("<PhoneStory views={livretDemoViews} />");
    expect(source).toContain("<PlanProfileScene copy={copy} />");
    expect(readSource("app/sitemap.ts")).toContain('toAbsoluteUrl("/coureurs")');
  });

  it("speaks to organizers with vous on the event creation page", () => {
    const source = readSource("app/organizers/page.tsx");

    expect(source).toContain("Créez votre événement gratuitement. Vous ne payez qu&apos;à la publication du livret");
    expect(source).toContain("ORGANIZER_TIER_PRICE_EUR.essential");
    expect(source).not.toContain("claim");
    expect(source).not.toContain("brouillon");
    expect(source).not.toMatch(/Crée ton|ton compte|Connecte-toi/);
    expect(source.indexOf("<Button>Créer un compte</Button>")).toBeGreaterThan(-1);
  });

  it("labels organizer navigation without confusing it with a runner race list", () => {
    const tabs = readSource("app/header-tabs.tsx");
    const menu = readSource("app/header-menu.tsx");

    expect(tabs).toContain("Espace organisateur");
    expect(menu).toContain("Espace organisateur");
    expect(tabs).not.toContain('"Mes courses"');
    expect(menu).not.toContain('"Mes courses"');
  });

  it("does not offer runner-owned race creation", () => {
    const selector = readSource("components/race-planner/RaceSelector.tsx");

    expect(selector).not.toContain("Course personnelle");
    expect(selector).not.toContain("Ajouter une course personnelle");
    expect(selector).toContain("Aucune course disponible.");
  });

  it("uses event terminology on the organizer creation page", () => {
    const source = readSource("app/organizers/page.tsx");

    expect(source).toContain("Créer mon événement");
    expect(source).not.toContain("Ajouter une course");
  });
});
