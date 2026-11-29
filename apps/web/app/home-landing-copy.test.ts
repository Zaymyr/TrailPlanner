import { describe, expect, it } from "vitest";

import { en } from "../locales/en";
import { fr } from "../locales/fr";
import { getHomeLandingCopy } from "../components/landing/home-copy";

describe("home landing copy", () => {
  const copy = getHomeLandingCopy("fr", fr.landing);

  it("makes one promise for both audiences, for running events in general", () => {
    expect(copy.hero.heading).toContain("tout le monde a la même information");
    expect(copy.hero.subheading).toContain("Livret coureur");
    expect(copy.hero.subheading).toContain("Livret supporter");
    expect(copy.hero.subheading).toMatch(/route/);
    expect(copy.hero.heading).not.toMatch(/trail/i);
  });

  it("opens one door per audience, runners in tu and organizers in vous", () => {
    expect(copy.doors.runner.label).toBe("Je suis coureur");
    expect(copy.doors.organizer.label).toBe("Je suis organisateur");
    expect(copy.doors.runner.title).toMatch(/ta course/);
    expect(copy.doors.organizer.title).toMatch(/Vos Livrets/);
    expect(copy.doors.runner.points).toHaveLength(3);
    expect(copy.doors.organizer.points).toHaveLength(3);
  });

  it("explains one publication feeding the two booklets in three captions", () => {
    expect(copy.flow.steps).toHaveLength(3);
    expect(copy.flow.sourceItems.length).toBeGreaterThanOrEqual(6);
    expect(copy.flow.runnerTarget.name).toBe("Livret coureur");
    expect(copy.flow.supporterTarget.name).toBe("Livret supporter");
  });

  it("keeps the runner promise and the illustrative plan on the runner page", () => {
    expect(copy.runner.heading).toContain("infos officielles");
    expect(copy.runner.heading).toContain("plan perso");
    expect(copy.runner.heading).not.toMatch(/trail/i);
    expect(copy.runner.planStations).toHaveLength(3);
    expect(copy.runner.planGauges).toHaveLength(3);
    expect(copy.runner.planNote).toMatch(/Exemple illustratif/);
    expect(copy.runner.priceFull.text).toContain("9,99 €");
    expect(copy.runner.priceFull.text).toContain("29,99 €");
  });

  it("describes the Livret coureur in how it works", () => {
    expect(copy.howItWorks.steps).toHaveLength(3);
    expect(copy.howItWorks.steps[0].title).toContain("Livret coureur");
  });

  it("uses tu and the current runner prices in the FAQ", () => {
    const text = copy.faq.items.map((item) => `${item.question} ${item.answer}`).join(" ");
    expect(text).not.toMatch(/Indiquez|Ajustez|Ajoutez|Exportez/);
    expect(text).toContain("9,99 €");
    expect(text).toContain("29,99 €");
    expect(text).not.toContain("offre annuelle");
    expect(copy.faq.ctaEyebrow).not.toBe(copy.faq.title);
  });

  it("keeps the English home copy aligned", () => {
    const english = getHomeLandingCopy("en", en.landing);
    expect(english.hero.runnerLabel).toBe("I am a runner");
    expect(english.doors.runner.label).toBe("I am a runner");
    expect(english.flow.steps).toHaveLength(copy.flow.steps.length);
    expect(english.runner.planStations).toHaveLength(copy.runner.planStations.length);
    expect(english.faq.items).toHaveLength(en.landing.faq.items.length);
  });
});
