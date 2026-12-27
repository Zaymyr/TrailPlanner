import { buildPlanSectionSummary, getBaseSpeedKph } from "@trailplanner/shared";
import { describe, expect, it } from "vitest";

import { toPlanTimelineValues } from "../../../../lib/plan-chronology";
import { estimateCourseTime } from "./quick-estimate";
import { buildSegments } from "./segments";

const baseValues = {
  raceDistanceKm: 10,
  elevationGain: 0,
  paceType: "pace" as const,
  paceMinutes: 5,
  paceSeconds: 0,
  speedKph: 0,
  fatigueLevel: 0.5,
  targetIntakePerHour: 60,
  waterIntakePerHour: 500,
  sodiumIntakePerHour: 1000,
  waterBagLiters: 1,
  aidStations: [],
};

describe("buildSegments", () => {
  it("prefers manual time overrides over adjusted pacing", () => {
    const segments = buildSegments(
      {
        ...baseValues,
        aidStations: [
          {
            name: "Aid 1",
            distanceKm: 5,
            paceAdjustmentMinutesPerKm: 2,
            segmentMinutesOverride: 30,
          },
        ],
      },
      "Start",
      "Finish",
      []
    );

    const firstSegment = segments[0];
    expect(firstSegment.segmentMinutes).toBe(30);
    expect(firstSegment.plannedMinutesOverride).toBe(30);
    expect(firstSegment.estimatedSegmentMinutes).toBe(25);
  });

  it("slows default timing on climbs using flat-equivalent distance", () => {
    const segments = buildSegments(
      {
        ...baseValues,
        aidStations: [{ name: "Aid 1", distanceKm: 1 }],
      },
      "Start",
      "Finish",
      [
        { distanceKm: 0, elevationM: 0 },
        { distanceKm: 1, elevationM: 100 },
        { distanceKm: 2, elevationM: 100 },
      ]
    );

    expect(segments[0].estimatedSegmentMinutes).toBeCloseTo(10);
    expect(segments[0].segmentMinutes).toBeCloseTo(10);
  });

  it("ignores duplicate and zero-length checkpoints from organizer data", () => {
    const segments = buildSegments(
      {
        ...baseValues,
        aidStations: [
          { name: "Départ dupliqué", distanceKm: 0 },
          { name: "Ravito", distanceKm: 5 },
          { name: "Arrivée organisateur", distanceKm: 5 },
          { name: "Arrivée source", distanceKm: 9.5 },
        ],
      },
      "Départ",
      "Arrivée",
      [],
    );

    expect(segments.map((segment) => [segment.from, segment.checkpoint, segment.segmentKm])).toEqual([
      ["Départ", "Ravito", 5],
      ["Ravito", "Arrivée", 5],
    ]);
    expect(segments.every((segment) => segment.segmentKm > 0)).toBe(true);
  });
});

describe("buildSegments on a race without GPX", () => {
  const courses = [
    { name: "short loop, no aid station", raceDistanceKm: 21, elevationGain: 1000, stationKms: [] },
    { name: "ultra, no aid station", raceDistanceKm: 104, elevationGain: 5600, stationKms: [] },
    { name: "ultra with aid stations", raceDistanceKm: 104, elevationGain: 5600, stationKms: [18, 41.5, 77] },
    { name: "uphill-only race", raceDistanceKm: 4, elevationGain: 1000, stationKms: [] },
  ];

  it.each(courses)("gives the time of the public estimate and of the app: $name", ({ raceDistanceKm, elevationGain, stationKms }) => {
    const aidStations = stationKms.map((distanceKm, index) => ({ name: `Ravito ${index + 1}`, distanceKm }));
    const values = { ...baseValues, raceDistanceKm, elevationGain, paceMinutes: 6, paceSeconds: 30, aidStations };

    const segments = buildSegments(values, "Départ", "Arrivée", []);
    const planSeconds = (segments.at(-1)?.etaMinutes ?? 0) * 60;
    const estimate = estimateCourseTime(
      { distanceKm: raceDistanceKm, elevationGainM: elevationGain, elevationLossM: 0, aidStations },
      6.5,
      baseValues.fatigueLevel
    );
    const appValues = toPlanTimelineValues(values);
    const appSeconds = segments.reduce((total, _segment, index) => {
      const target = index === 0 ? ("start" as const) : index;
      const summary = buildPlanSectionSummary({ values: appValues, elevationProfile: [], baseSpeedKph: getBaseSpeedKph(appValues), target });
      return total + (summary?.durationMin ?? 0) * 60;
    }, 0);

    expect(Math.abs(planSeconds - (estimate?.totalSeconds ?? 0))).toBeLessThan(2);
    expect(Math.abs(planSeconds - appSeconds)).toBeLessThan(5);
  });

  it("spreads the published D+ and the descent, and the sections add up exactly", () => {
    const segments = buildSegments(
      {
        ...baseValues,
        raceDistanceKm: 33,
        elevationGain: 1250,
        aidStations: [7, 13, 22].map((distanceKm) => ({ name: `Ravito ${distanceKm}`, distanceKm })),
      },
      "Départ",
      "Arrivée",
      []
    );
    expect(segments).toHaveLength(4);
    expect(segments.reduce((total, segment) => total + (segment.elevationGainM ?? 0), 0)).toBe(1250);
    expect(segments.reduce((total, segment) => total + (segment.elevationLossM ?? 0), 0)).toBe(1250);
    expect(segments[0].elevationGainM).toBe(265);
  });

  it("ignores the published D+ as soon as a profile is known", () => {
    const [segment] = buildSegments({ ...baseValues, elevationGain: 900 }, "Départ", "Arrivée", [
      { distanceKm: 0, elevationM: 100 },
      { distanceKm: 10, elevationM: 300 },
    ]);
    expect(segment).toMatchObject({ elevationGainM: 200, elevationLossM: 0 });
  });
});
