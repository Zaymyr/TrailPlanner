import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EstimateJourney } from "./EstimateJourney";
import { QuickRaceEstimate } from "./QuickRaceEstimate";

describe("EstimateJourney", () => {
  it("names the current step out of four and marks it", () => {
    const html = renderToStaticMarkup(createElement(EstimateJourney, { current: 2 }));
    expect(html).toContain("Étape 2 sur 4");
    expect(html).toContain("Indique ton allure sur le plat");
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain("Ta course");
    expect(html).toContain("Ton plan");
  });

  it("turns completed steps into back buttons only when a handler is given", () => {
    const withHandler = renderToStaticMarkup(createElement(EstimateJourney, { current: 3, onStepClick: () => {} }));
    expect(withHandler).toContain("Revenir à l’étape 1 : Ta course");
    expect(withHandler).toContain("Revenir à l’étape 2 : Ton allure");
    expect(withHandler).not.toContain("Revenir à l’étape 3");

    const readOnly = renderToStaticMarkup(createElement(EstimateJourney, { current: 3 }));
    expect(readOnly).not.toContain("<button");
  });
});

describe("QuickRaceEstimate", () => {
  it("opens on step 2 with a single question and a single action", () => {
    const html = renderToStaticMarkup(
      createElement(QuickRaceEstimate, {
        race: { id: "r1", name: "Trail Test", slug: "trail-test", distanceKm: 42, elevationGainM: 2000, date: null },
        onOpenPlan: () => {},
      }),
    );
    expect(html).toContain("Étape 2 sur 4");
    expect(html).toContain("À quelle allure cours-tu sur le plat ?");
    expect(html).toContain("Calculer mon temps");
    expect(html).not.toContain("Voir mon plan de course");
  });
});
