import { describe, expect, it } from "vitest";

import { estimateCourseTime } from "../app/(planner)/race-planner/utils/quick-estimate";
import {
  buildCutoffPlan,
  buildExampleCutoffs,
  formatRaceClock,
  getTightestPassage,
  placeCutoffs,
  type CutoffPassage,
} from "./cutoff-calculator";

const course = { distanceKm: 50, elevationGainM: 2500 };
const engineCourse = { ...course, elevationLossM: null };
const finishHours = (startTime: string, distanceKm: number, elevationGainM: number, time: string) => {
  const [finish] = placeCutoffs(startTime, { distanceKm, elevationGainM }, [{ distanceKm, time, dayOffset: null }]);
  return finish.limitMinutes === null ? null : finish.limitMinutes / 60;
};

describe("day of a cutoff", () => {
  it("is the first one after the start on a short race, midnight included", () => {
    expect(finishHours("08:00", 30, 1500, "15:30")).toBe(7.5);
    expect(finishHours("20:00", 30, 1500, "02:00")).toBe(6);
  });

  it("skips the days nobody could make on an ultra", () => {
    expect(finishHours("05:00", 170, 11_000, "12:00")).toBe(55);
    expect(finishHours("04:00", 94.8, 5900, "09:00")).toBe(29);
    expect(finishHours("06:00", 82.3, 5120, "23:30")).toBe(17.5);
  });

  it("never goes back in time along the course, whatever the order received", () => {
    const placements = placeCutoffs("22:00", { distanceKm: 80, elevationGainM: 4500 }, [
      { distanceKm: 80, time: "20:00", dayOffset: null },
      { distanceKm: 25, time: "03:00", dayOffset: null },
      { distanceKm: 50, time: "11:00", dayOffset: null },
    ]);
    expect(placements.map((placement) => [placement.limitMinutes, placement.dayOffset])).toEqual([
      [22 * 60, 1],
      [5 * 60, 1],
      [13 * 60, 1],
    ]);
  });

  it("is the chosen one when the runner corrects it", () => {
    const place = (cutoffs: { distanceKm: number; time: string; dayOffset: number | null }[]) =>
      placeCutoffs("22:00", { distanceKm: 175, elevationGainM: 10_000 }, cutoffs);
    expect(place([{ distanceKm: 175, time: "16:00", dayOffset: 3 }])[0]).toEqual({ limitMinutes: 66 * 60, dayOffset: 3, error: null });
    expect(place([{ distanceKm: 175, time: "16:00", dayOffset: 0 }])[0].error).toBe("before_start");
    expect(
      place([
        { distanceKm: 60, time: "16:00", dayOffset: 2 },
        { distanceKm: 175, time: "16:00", dayOffset: 1 },
      ])[1].error,
    ).toBe("before_previous");
  });

  it("asks for the hour when the start or the cutoff is missing", () => {
    const missing = { limitMinutes: null, dayOffset: null, error: "time" };
    expect(placeCutoffs("08:00", course, [{ distanceKm: 50, time: "", dayOffset: null }])).toEqual([missing]);
    expect(placeCutoffs("", course, [{ distanceKm: 50, time: "18:00", dayOffset: null }])).toEqual([missing]);
  });
});

describe("margins", () => {
  const cutoffs = [
    { distanceKm: 50, limitMinutes: 750 },
    { distanceKm: 18, limitMinutes: 240 },
  ];

  it("compares each passage of the shared engine with its cutoff, in course order", () => {
    const plan = buildCutoffPlan(engineCourse, 7.5, cutoffs);
    const estimate = estimateCourseTime(engineCourse, 7.5);
    expect(plan?.passages.map((passage) => passage.distanceKm)).toEqual([18, 50]);
    for (const passage of plan?.passages ?? []) {
      expect(passage.marginMinutes).toBe(passage.limitMinutes - passage.passageMinutes);
    }
    expect(Math.abs((plan?.totalMinutes ?? 0) - (estimate?.totalSeconds ?? 0) / 60)).toBeLessThanOrEqual(1);
    expect(plan?.passages.at(-1)?.passageMinutes).toBe(plan?.totalMinutes);
  });

  it("is tight under 10 % of the time already run, late below zero", () => {
    const [passage] = buildCutoffPlan(engineCourse, 7, [{ distanceKm: 30, limitMinutes: 1000 }])!.passages;
    const statusFor = (margin: number) =>
      buildCutoffPlan(engineCourse, 7, [{ distanceKm: 30, limitMinutes: passage.passageMinutes + margin }])!.passages[0].status;
    expect(statusFor(-1)).toBe("late");
    expect(statusFor(0)).toBe("tight");
    expect(statusFor(Math.ceil(passage.passageMinutes * 0.1) - 1)).toBe("tight");
    expect(statusFor(Math.ceil(passage.passageMinutes * 0.1))).toBe("ok");
  });

  it("finds the slowest pace that passes every cutoff", () => {
    const slowest = buildCutoffPlan(engineCourse, 6, cutoffs)!.slowestFlatPaceMinPerKm!;
    const isLate = (pace: number) => buildCutoffPlan(engineCourse, pace, cutoffs)!.passages.some(({ status }) => status === "late");
    expect(isLate(slowest)).toBe(false);
    expect(isLate(slowest + 5 / 60)).toBe(true);
    expect(buildCutoffPlan(engineCourse, 6, [{ distanceKm: 50, limitMinutes: 60 }])!.slowestFlatPaceMinPerKm).toBeNull();
  });

  it("uses the real profile when there is one", () => {
    const points = [
      { distanceKm: 0, elevationM: 0 },
      { distanceKm: 20, elevationM: 2500 },
      { distanceKm: 50, elevationM: 0 },
    ];
    const at20Km = [{ distanceKm: 20, limitMinutes: 600 }];
    const spread = buildCutoffPlan(engineCourse, 7, at20Km)!;
    const profiled = buildCutoffPlan({ ...engineCourse, elevationLossM: 2500, points }, 7, at20Km)!;
    expect(spread.usesProfile).toBe(false);
    expect(profiled.usesProfile).toBe(true);
    expect(profiled.passages[0].passageMinutes).toBeGreaterThan(spread.passages[0].passageMinutes);
  });

  it("points at the smallest margin, the first one when two are equal", () => {
    const passage = (distanceKm: number, marginMinutes: number) => ({ distanceKm, marginMinutes }) as CutoffPassage;
    expect(getTightestPassage([passage(10, 30), passage(20, 12), passage(30, 12)]).distanceKm).toBe(20);
  });
});

describe("example cutoffs", () => {
  it("fall on the day the calculator guesses", () => {
    for (const [distanceKm, elevationGainM] of [[5, 100], [20, 1000], [50, 2500], [80, 4500], [170, 10_000]]) {
      const target = { distanceKm, elevationGainM };
      const example = buildExampleCutoffs(target, "08:00");
      const placed = placeCutoffs("08:00", target, example.map((cutoff) => ({ ...cutoff, dayOffset: null })));
      expect(placed.map(({ dayOffset }) => dayOffset)).toEqual(example.map(({ dayOffset }) => dayOffset));
    }
  });

  it("writes the day only after midnight", () => {
    expect(formatRaceClock("08:00", 390)).toBe("14:30");
    expect(formatRaceClock("08:00", 18 * 60 + 10)).toBe("J+1 · 02:10");
  });
});
