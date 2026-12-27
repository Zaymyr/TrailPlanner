import { describe, expect, it } from "vitest";

import {
  buildTrailTimeTable,
  getKmEffort,
  getTrailTimeRange,
  parseTrailDistanceKm,
  parseTrailGainM,
  readFlatPace,
} from "./trail-time-calculator";

describe("trail time inputs", () => {
  it("reads French and English decimals and rejects impossible distances", () => {
    expect(parseTrailDistanceKm("42,2")).toBe(42.2);
    expect(parseTrailDistanceKm("42.2")).toBe(42.2);
    expect(parseTrailDistanceKm(" 100 ")).toBe(100);
    for (const value of ["", "0", "abc", "1,2,3", "500"]) expect(parseTrailDistanceKm(value)).toBeNull();
  });

  it("reads a D+ with thousands separators and never turns an empty field into 0", () => {
    expect(parseTrailGainM("2 500")).toBe(2500);
    expect(parseTrailGainM("2\u202f500")).toBe(2500);
    expect(parseTrailGainM("0")).toBe(0);
    expect(parseTrailGainM("")).toBeNull();
    expect(parseTrailGainM("40000")).toBeNull();
  });

  it("converts each input mode to a flat pace", () => {
    expect(readFlatPace("pace", "6", "30")).toBe(6.5);
    expect(readFlatPace("pace", "6", "")).toBe(6);
    expect(readFlatPace("flat10k", "65", "00")).toBe(6.5);
    expect(readFlatPace("utmb", "400", "")).toBeCloseTo(8, 5);
  });

  it("rejects missing or out-of-range paces", () => {
    expect(readFlatPace("pace", "", "30")).toBeNull();
    expect(readFlatPace("pace", "2", "59")).toBeNull();
    expect(readFlatPace("pace", "6", "75")).toBeNull();
    expect(readFlatPace("flat10k", "20", "00")).toBeNull();
    expect(readFlatPace("utmb", "", "")).toBeNull();
    expect(readFlatPace("utmb", "2000", "")).toBeNull();
  });
});

describe("trail time figures", () => {
  it("computes the common km-effort", () => {
    expect(getKmEffort(30, 1500)).toBe(45);
  });

  it("rounds the range outwards to 5 minutes, or to the minute under two hours", () => {
    expect(getTrailTimeRange(5 * 3600 + 25 * 60)).toEqual({ lowSeconds: 4 * 3600 + 50 * 60, highSeconds: 6 * 3600 });
    expect(getTrailTimeRange(3600)).toEqual({ lowSeconds: 54 * 60, highSeconds: 66 * 60 });
  });

  it("publishes a table that matches the worked example of the page", () => {
    const table = buildTrailTimeTable();
    const example = table.find((row) => row.distanceKm === 30);
    expect(example?.times.find((time) => time.key === "regular")?.totalSeconds).toBe(5 * 3600 + 25 * 60);
    for (const row of table) {
      const [confirmed, regular, discovery] = row.times.map((time) => time.totalSeconds);
      expect(confirmed).toBeLessThan(regular);
      expect(regular).toBeLessThan(discovery);
    }
  });
});
