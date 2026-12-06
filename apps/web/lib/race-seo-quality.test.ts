import { describe, expect, it } from "vitest";

import { isThinRace } from "./race-seo-quality";

describe("isThinRace", () => {
  it("flags a race without D+, GPX or aid station", () => {
    expect(isThinRace({ elevationGainM: null, hasRoute: false, hasAidStations: false })).toBe(true);
    expect(isThinRace({ elevationGainM: 0, hasRoute: false, hasAidStations: false })).toBe(true);
  });

  it("keeps a race indexable as soon as one fact fills in", () => {
    expect(isThinRace({ elevationGainM: 1300, hasRoute: false, hasAidStations: false })).toBe(false);
    expect(isThinRace({ elevationGainM: null, hasRoute: true, hasAidStations: false })).toBe(false);
    expect(isThinRace({ elevationGainM: null, hasRoute: false, hasAidStations: true })).toBe(false);
  });
});
