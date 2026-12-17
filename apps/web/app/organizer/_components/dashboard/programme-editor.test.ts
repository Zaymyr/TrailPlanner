import { describe, expect, it } from "vitest";

import { programmeItemIssues, sortProgrammeItems, type ProgrammeItem } from "./programme-editor";

const item = (id: string, date: string | null, startTime: string | null, title = id): ProgrammeItem => ({
  id, type: "animation", title, date, startTime, endTime: null, location: null, description: null,
});

describe("sortProgrammeItems", () => {
  it("orders by date then start time, undated and untimed last, stable on ties", () => {
    const sorted = sortProgrammeItems([
      item("late", "2027-04-17", "19:15"),
      item("undated", null, "08:00"),
      item("friday", "2027-04-16", "18:00"),
      item("untimed", "2027-04-17", null),
      item("early-a", "2027-04-17", "09:30"),
      item("early-b", "2027-04-17", "09:30"),
    ]);
    expect(sorted.map((entry) => entry.id)).toEqual(["friday", "early-a", "early-b", "late", "untimed", "undated"]);
  });
});

describe("programmeItemIssues", () => {
  it("requires the title and start time the Livret supporter needs", () => {
    expect(programmeItemIssues({ title: " ", startTime: null, endTime: null })).toEqual(["Indique un titre.", "Indique l’heure de début."]);
    expect(programmeItemIssues({ title: "Concert", startTime: "19:15", endTime: null })).toEqual([]);
  });

  it("rejects an end before the start", () => {
    expect(programmeItemIssues({ title: "Concert", startTime: "19:15", endTime: "18:00" })).toEqual(["La fin doit suivre le début."]);
  });
});
