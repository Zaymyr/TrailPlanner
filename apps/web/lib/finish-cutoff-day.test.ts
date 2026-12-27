import { describe, expect, it } from "vitest";

import { readFinishCutoffDay } from "./finish-cutoff-day";

describe("day of the finish read from the maximum time", () => {
  it.each([
    ["22:00", "16:00", "66 h max", 3],
    ["17:00", "08:45", "39 h 45 max", 2],
    ["17:00", "23:59", "Temps maximum : 31 h.", 1],
    ["01:00", "20:00", "Temps maximal : 19 h.", 0],
    ["09:30", "17:35", "Temps maximum 8h05. Barrières : BH 1 — km 22,7 : avant 12h40", 0],
    ["05:00", "14:00", "Barrières : km 23 en 3h00 maximum (soit 8h00), arrivée en 9h00 maximum (soit 14h00).", 0],
  ])("%s → %s with « %s »", (start, finish, note, day) => {
    expect(readFinishCutoffDay(start, finish, note)).toBe(day);
  });

  it("gives nothing without a maximum time that ends at the finish cutoff", () => {
    expect(readFinishCutoffDay("22:00", "16:00", null)).toBeNull();
    expect(readFinishCutoffDay("22:00", "16:00", "Arrivée fermée à 16:00.")).toBeNull();
    expect(readFinishCutoffDay("22:00", "16:00", "60 h max")).toBeNull();
    expect(readFinishCutoffDay(null, "16:00", "66 h max")).toBeNull();
    expect(readFinishCutoffDay("22:00", null, "66 h max")).toBeNull();
    // A written date already gives the day.
    expect(readFinishCutoffDay("22:00", "dimanche 18/10 à 16h", "66 h max")).toBeNull();
  });
});
