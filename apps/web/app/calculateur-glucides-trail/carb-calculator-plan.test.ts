import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  CARB_CALCULATOR_WIDGET_ATTRIBUTE,
  CARB_CALCULATOR_WIDGET_NAME,
  CARB_CALCULATOR_RESIZE_MESSAGE,
  buildCarbCalculatorEmbedSnippet,
} from "../../lib/carb-calculator-embed";
import {
  formatCount,
  formatDurationHours,
  getCarbEquivalents,
  getGaugeRatio,
  getGelsPerHour,
  toCarbCalculatorSliders,
} from "../../lib/carb-calculator-plan";

describe("carb calculator plan helpers", () => {
  it("converts the total into gels, bars and drink flasks", () => {
    expect(getCarbEquivalents(360).map(({ id, count }) => [id, count])).toEqual([
      ["gel", 14.4],
      ["bar", 16.4],
      ["drink", 12],
    ]);
    expect(getCarbEquivalents(0)).toEqual([]);
  });

  it("gives gels per hour for the share card", () => {
    expect(getGelsPerHour(60)).toBe(2.5);
    expect(getGelsPerHour(0)).toBe(0);
  });

  it("formats values for French readers", () => {
    expect(formatCount(2.5)).toBe("2,5");
    expect(formatCount(3)).toBe("3");
    expect(formatDurationHours(0.5)).toBe("30 min");
    expect(formatDurationHours(6)).toBe("6 h");
    expect(formatDurationHours(12.5)).toBe("12 h 30");
    expect(getGaugeRatio(60)).toBe(0.5);
    expect(getGaugeRatio(500)).toBe(1);
  });

  it("puts a course from another tool on the slider steps", () => {
    expect(toCarbCalculatorSliders({ durationHours: 9.04, distanceKm: 50.4, elevationGainM: 2540 })).toEqual({
      duration: 9,
      distance: 50,
      elevation: 2500,
    });
    expect(toCarbCalculatorSliders({ durationHours: 46, distanceKm: 330, elevationGainM: 24000 })).toEqual({
      duration: 30,
      distance: 200,
      elevation: 15000,
    });
    expect(toCarbCalculatorSliders({ durationHours: 0.1, distanceKm: 1, elevationGainM: 0 })).toEqual({
      duration: 0.5,
      distance: 5,
      elevation: 0,
    });
  });
});

describe("carb calculator widget", () => {
  it("builds a crawlable followed link plus the async script", () => {
    const snippet = buildCarbCalculatorEmbedSnippet("https://pace-yourself.com");
    expect(snippet).toContain(
      `<a href="https://pace-yourself.com/calculateur-glucides-trail" ${CARB_CALCULATOR_WIDGET_ATTRIBUTE}="${CARB_CALCULATOR_WIDGET_NAME}">`,
    );
    expect(snippet).not.toContain("nofollow");
    expect(snippet).not.toContain("data-marque");
    expect(snippet).toContain('<script src="https://pace-yourself.com/embed/calculateur-glucides.js" async></script>');
  });

  it("adds the brand and its chosen products to the link", () => {
    const snippet = buildCarbCalculatorEmbedSnippet("https://pace-yourself.com", {
      brand: '1DEFY"><x',
      productSlugs: ["1defy-gel-energetique-citron-34g", "1defy-in-effort-citron-38g"],
    });
    expect(snippet).toContain('data-marque="1DEFY&quot;&gt;&lt;x"');
    expect(snippet).toContain('data-produits="1defy-gel-energetique-citron-34g,1defy-in-effort-citron-38g"');
    expect(buildCarbCalculatorEmbedSnippet("https://pace-yourself.com", { productSlugs: ["a"] })).not.toContain(
      "data-produits",
    );
  });

  it("keeps the public script in step with the shared contract", () => {
    const script = readFileSync(resolve(process.cwd(), "public/embed/calculateur-glucides.js"), "utf8");
    expect(script).toContain(`var ATTRIBUTE = "${CARB_CALCULATOR_WIDGET_ATTRIBUTE}";`);
    expect(script).toContain(`var WIDGET = "${CARB_CALCULATOR_WIDGET_NAME}";`);
    expect(script).toContain(`var RESIZE_MESSAGE = "${CARB_CALCULATOR_RESIZE_MESSAGE}";`);
    // The host-page link is the mount point and must never be removed.
    expect(script).toContain("link.parentNode.insertBefore(iframe, link)");
    expect(script).not.toMatch(/link\.(remove|parentNode\.removeChild)/);
    expect(script).toContain('link.getAttribute("data-marque")');
    expect(script).toContain('frameUrl.searchParams.set("marque"');
  });

  it("lets only /embed pages be framed", () => {
    const config = readFileSync(resolve(process.cwd(), "next.config.mjs"), "utf8");
    expect(config).toContain("source: '/((?!embed/).*)'");
    expect(config).toContain("source: '/embed/:path*'");
  });
});
