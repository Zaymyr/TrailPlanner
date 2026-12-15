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
  buildFuelSlots,
  formatCount,
  formatDurationHours,
  getCarbEquivalents,
  getGaugeRatio,
  getGelIntervalMinutes,
  getGelsPerHour,
} from "../../lib/carb-calculator-plan";

describe("carb calculator plan helpers", () => {
  it("splits the effort into hourly slots with a shorter last slot", () => {
    expect(buildFuelSlots(2.5, 60)).toEqual([
      { hour: 1, fraction: 1, grams: 60 },
      { hour: 2, fraction: 1, grams: 60 },
      { hour: 3, fraction: 0.5, grams: 30 },
    ]);
    expect(buildFuelSlots(0.5, 0)).toEqual([]);
  });

  it("converts the total into gels, bars and drink flasks", () => {
    expect(getCarbEquivalents(360).map(({ id, count }) => [id, count])).toEqual([
      ["gel", 14.4],
      ["bar", 9],
      ["drink", 12],
    ]);
    expect(getCarbEquivalents(0)).toEqual([]);
  });

  it("gives gels per hour and the interval between two gels", () => {
    expect(getGelsPerHour(60)).toBe(2.5);
    expect(getGelsPerHour(90)).toBe(3.5);
    expect(getGelIntervalMinutes(60)).toBe(25);
    expect(getGelIntervalMinutes(90)).toBe(15);
    expect(getGelIntervalMinutes(0)).toBeNull();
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
});

describe("carb calculator widget", () => {
  it("builds a crawlable followed link plus the async script", () => {
    const snippet = buildCarbCalculatorEmbedSnippet("https://pace-yourself.com");
    expect(snippet).toContain(
      `<a href="https://pace-yourself.com/calculateur-glucides-trail" ${CARB_CALCULATOR_WIDGET_ATTRIBUTE}="${CARB_CALCULATOR_WIDGET_NAME}">`,
    );
    expect(snippet).not.toContain("nofollow");
    expect(snippet).toContain('<script src="https://pace-yourself.com/embed/calculateur-glucides.js" async></script>');
  });

  it("keeps the public script in step with the shared contract", () => {
    const script = readFileSync(resolve(process.cwd(), "public/embed/calculateur-glucides.js"), "utf8");
    expect(script).toContain(`var ATTRIBUTE = "${CARB_CALCULATOR_WIDGET_ATTRIBUTE}";`);
    expect(script).toContain(`var WIDGET = "${CARB_CALCULATOR_WIDGET_NAME}";`);
    expect(script).toContain(`var RESIZE_MESSAGE = "${CARB_CALCULATOR_RESIZE_MESSAGE}";`);
    // The host-page link is the mount point and must never be removed.
    expect(script).toContain("link.parentNode.insertBefore(iframe, link)");
    expect(script).not.toMatch(/link\.(remove|parentNode\.removeChild)/);
  });

  it("lets only /embed pages be framed", () => {
    const config = readFileSync(resolve(process.cwd(), "next.config.mjs"), "utf8");
    expect(config).toContain("source: '/((?!embed/).*)'");
    expect(config).toContain("source: '/embed/:path*'");
  });
});
