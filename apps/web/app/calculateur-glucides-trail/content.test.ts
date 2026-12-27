import { describe, expect, it } from "vitest";

import { CARB_FAQ, CARB_SOURCES, CARB_TABLE, FUEL_EXAMPLE } from "./content";

describe("carb calculator page content", () => {
  it("shows the three tolerances of the tool, never decreasing with the duration", () => {
    expect(CARB_TABLE.find((row) => row.label === "6 h")).toEqual({
      label: "6 h",
      sensitive: 30,
      average: 60,
      trained: 90,
      averageTotal: 360,
    });
    CARB_TABLE.slice(1).forEach((row, index) => {
      expect(row.average).toBeGreaterThanOrEqual(CARB_TABLE[index].average);
      expect(row.averageTotal).toBeGreaterThan(CARB_TABLE[index].averageTotal);
    });
  });

  it("reaches the target of its example with one flask and one gel an hour, plus a spare gel", () => {
    expect(FUEL_EXAMPLE.flasks.count).toBe(FUEL_EXAMPLE.durationHours);
    expect(FUEL_EXAMPLE.gels.count).toBe(FUEL_EXAMPLE.durationHours + 1);
    expect(Math.abs(FUEL_EXAMPLE.plannedCarbs - FUEL_EXAMPLE.totalCarbs)).toBeLessThanOrEqual(10);
  });

  it("answers the 50 km question with the figures of the time calculator", () => {
    expect(CARB_FAQ[0].answer).toContain("Environ 60 g par heure");
    expect(CARB_FAQ[0].answer).toContain("9 h 02");
    expect(CARB_FAQ[0].answer).toContain("540 g");
  });

  it("links every study to a public page", () => {
    for (const { href } of Object.values(CARB_SOURCES)) {
      expect(href).toMatch(/^https:\/\/(pmc|pubmed)\.ncbi\.nlm\.nih\.gov\//);
    }
    expect(CARB_FAQ.filter((item) => item.source)).toHaveLength(4);
  });
});
