import { describe, expect, it } from "vitest";

import { estimateCourseTime, flatPaceFromUtmbIndex } from "../../(planner)/race-planner/utils/quick-estimate";
import { buildReferenceEstimates, buildUtmbIndexEstimates } from "./race-time-estimates";

const race = {
  distanceKm: 60,
  elevationGainM: 3000,
  elevationLossM: null,
  routePreview: null,
  aidStations: [],
};

describe("race time estimates", () => {
  it("gives a faster time to every higher UTMB Index", () => {
    const estimates = buildUtmbIndexEstimates(race);
    expect(estimates.map((estimate) => estimate.utmbIndex)).toEqual([300, 350, 400, 450, 500, 600, 700, 800]);
    const times = estimates.map((estimate) => estimate.totalSeconds);
    expect(times).toEqual([...times].sort((left, right) => right - left));
    expect(new Set(times).size).toBe(times.length);
  });

  it("matches the trail time calculator for the same course and index", () => {
    const flatPace = flatPaceFromUtmbIndex(500);
    const calculator = estimateCourseTime({ distanceKm: 60, elevationGainM: 3000 }, flatPace!);
    expect(buildUtmbIndexEstimates(race).find((estimate) => estimate.utmbIndex === 500)?.totalSeconds).toBe(
      calculator?.totalSeconds,
    );
  });

  it("publishes nothing without a known distance and D+", () => {
    for (const missing of [{ distanceKm: null }, { distanceKm: 0 }, { elevationGainM: null }]) {
      expect(buildReferenceEstimates({ ...race, ...missing })).toEqual([]);
      expect(buildUtmbIndexEstimates({ ...race, ...missing })).toEqual([]);
    }
  });
});
