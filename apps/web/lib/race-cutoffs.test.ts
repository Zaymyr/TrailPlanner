import { describe, expect, it } from "vitest";

import { readPublishedCutoffs } from "./race-cutoffs";

type Race = Parameters<typeof readPublishedCutoffs>[0];
const station = (name: string, distanceKm: number, cutoffTime: string | null, cutoffDayOffset: number | null = null) =>
  ({ name, distanceKm, cutoffTime, cutoffDayOffset });
const createRace = ({
  startTime = "05:00",
  finishCutoffTime = null,
  finishCutoffDayOffset = null,
  cutoffNote = null,
  stations = [],
  distanceKm = 80,
}: {
  startTime?: string | null;
  finishCutoffTime?: string | null;
  finishCutoffDayOffset?: number | null;
  cutoffNote?: string | null;
  stations?: ReturnType<typeof station>[];
  distanceKm?: number | null;
}) =>
  ({
    date: "2027-06-12",
    distanceKm,
    aidStationDetails: stations,
    practical: { schedule: { startTime, finishCutoffTime, finishCutoffDayOffset, cutoffNote } },
  }) as unknown as Race;

describe("published cutoffs", () => {
  it("reads free text in course order and leaves out what has no clock", () => {
    const race = createRace({
      finishCutoffTime: "2h le dimanche matin",
      stations: [
        station("Col", 40, "à confirmer"),
        station("Refuge", 55, "avant 16h30"),
        station("Village", 22, "11:00"),
        station("Source", 60, null),
      ],
    });
    expect(readPublishedCutoffs(race)).toEqual({
      startTime: "05:00",
      cutoffs: [
        { name: "Village", distanceKm: 22, time: "11:00", dayOffset: null },
        { name: "Refuge", distanceKm: 55, time: "16:30", dayOffset: null },
        { name: null, distanceKm: 80, time: "02:00", dayOffset: null },
      ],
    });
  });

  it("takes the finish from the last station when the schedule has none, without listing it twice", () => {
    const stations = [station("Village", 22, "11:00"), station("Arrivée", 80, "23:00")];
    const expected = [
      { name: "Village", distanceKm: 22, time: "11:00", dayOffset: null },
      { name: null, distanceKm: 80, time: "23:00", dayOffset: null },
    ];
    expect(readPublishedCutoffs(createRace({ stations })).cutoffs).toEqual(expected);
    expect(readPublishedCutoffs(createRace({ stations, finishCutoffTime: "23h" })).cutoffs).toEqual(expected);
  });

  it("keeps the days chosen by the organizer", () => {
    const race = createRace({
      finishCutoffTime: "12:00",
      finishCutoffDayOffset: 2,
      cutoffNote: "31 h max",
      distanceKm: 170,
      stations: [station("Ristolas", 90, "02:15", 1), station("Arvieux", 25, "11:30", 0)],
    });
    expect(readPublishedCutoffs(race).cutoffs.map(({ time, dayOffset }) => [time, dayOffset])).toEqual([
      ["11:30", 0],
      ["02:15", 1],
      ["12:00", 2],
    ]);
  });

  it("reads the day of the finish in the maximum time", () => {
    const race = createRace({
      startTime: "22:00",
      finishCutoffTime: "16:00",
      cutoffNote: "66 h max",
      distanceKm: 180,
      stations: [station("Cilaos", 65, "18:00")],
    });
    expect(readPublishedCutoffs(race).cutoffs).toEqual([
      { name: "Cilaos", distanceKm: 65, time: "18:00", dayOffset: null },
      { name: null, distanceKm: 180, time: "16:00", dayOffset: 3 },
    ]);
  });

  it("gives the start alone when nothing else is published", () => {
    expect(readPublishedCutoffs(createRace({ startTime: "6h30" }))).toEqual({ startTime: "06:30", cutoffs: [] });
    expect(readPublishedCutoffs(createRace({ startTime: null, distanceKm: null }))).toEqual({ startTime: null, cutoffs: [] });
  });
});
