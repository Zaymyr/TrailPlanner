import { describe, expect, it } from "vitest";

import { CUTOFF_EXAMPLE, CUTOFF_FAQ, USUAL_CUTOFF_TABLE } from "./content";

describe("cutoff calculator page", () => {
  it("shows an example whose first margin is the smallest, as its title says", () => {
    expect(CUTOFF_EXAMPLE.rows.map((row) => [row.place, row.margin])).toEqual([
      ["Km 18", "15 min"],
      ["Km 35", "1 h 12"],
      ["Arrivée", "2 h 02"],
    ]);
  });

  it("gives every format its usual cutoffs and its slowest pace", () => {
    expect(USUAL_CUTOFF_TABLE.every((row) => row.slowestPace)).toBe(true);
    expect(USUAL_CUTOFF_TABLE.find((row) => row.distanceKm === 50)).toMatchObject({ low: "10 h 00", high: "13 h 15" });
  });

  it("answers in plain text, without an unresolved value", () => {
    for (const { answer } of CUTOFF_FAQ) expect(answer).not.toMatch(/undefined|null|NaN|vous|votre/);
  });
});
