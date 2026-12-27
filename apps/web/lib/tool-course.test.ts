import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handOverToolCourse, parseToolDistanceKm, parseToolGainM, takeHandedOverToolCourse } from "./tool-course";

describe("tool course inputs", () => {
  it("reads French and English decimals and rejects impossible distances", () => {
    expect(parseToolDistanceKm("42,2")).toBe(42.2);
    expect(parseToolDistanceKm("42.2")).toBe(42.2);
    expect(parseToolDistanceKm(" 100 ")).toBe(100);
    for (const value of ["", "0", "abc", "1,2,3", "500"]) expect(parseToolDistanceKm(value)).toBeNull();
  });

  it("reads a D+ with thousands separators and never turns an empty field into 0", () => {
    expect(parseToolGainM("2 500")).toBe(2500);
    expect(parseToolGainM("2\u202f500")).toBe(2500);
    expect(parseToolGainM("0")).toBe(0);
    expect(parseToolGainM("")).toBeNull();
    expect(parseToolGainM("40000")).toBeNull();
  });
});

describe("course handed over to the next tool", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
        removeItem: (key: string) => void storage.delete(key),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is read once", () => {
    const course = { distanceKm: 50.4, elevationGainM: 2210, race: null };
    handOverToolCourse(course);
    expect(takeHandedOverToolCourse()).toEqual(course);
    expect(takeHandedOverToolCourse()).toBeNull();
  });

  it("keeps the duration found by the time calculator", () => {
    const course = { distanceKm: 50, elevationGainM: 2500, race: null, durationHours: 9.04 };
    handOverToolCourse(course);
    expect(takeHandedOverToolCourse()).toEqual(course);
  });

  it("keeps the level typed in the time calculator", () => {
    const course = { distanceKm: 50, elevationGainM: 2500, race: null, pace: { mode: "flat10k" as const, first: "65", second: "00" } };
    handOverToolCourse(course);
    expect(takeHandedOverToolCourse()).toEqual(course);
  });

  it("is ignored when the stored value is not a valid course", () => {
    const course = { distanceKm: 50, elevationGainM: 1, race: null };
    for (const value of [
      "{",
      "null",
      JSON.stringify({ ...course, distanceKm: 9000 }),
      JSON.stringify({ ...course, durationHours: "9" }),
      JSON.stringify({ ...course, pace: { mode: "pace", first: "6min", second: "30" } }),
    ]) {
      storage.set("runner.toolCourse", value);
      expect(takeHandedOverToolCourse()).toBeNull();
    }
  });
});
