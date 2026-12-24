import { describe, expect, it } from "vitest";

import {
  collectSavedDraftIds,
  getCoursePointKey,
  getLoadedCourseCollections,
  getMissingCourseCollections,
  getRequiredCourseCollections,
  withDraftKeys,
  withSavedDraftIds,
} from "./course-collections";

describe("course collections", () => {
  it("requires relays and products only when their section is on", () => {
    expect(getRequiredCourseCollections(null)).toEqual(["aidStations", "supporterPoints"]);
    expect(getRequiredCourseCollections({ relay: true, official_products: true, supporter_points: false }))
      .toEqual(["aidStations", "relayPoints", "stationProducts"]);
  });

  it("tells an empty list from a list that was never loaded", () => {
    const loaded = getLoadedCourseCollections({ aidStations: [], supporterPoints: undefined });
    expect(loaded).toEqual(["aidStations"]);
    expect(getMissingCourseCollections({ relay: true }, loaded)).toEqual(["relayPoints", "supporterPoints"]);
  });
});

describe("ids of points created while a save is running", () => {
  const submitted = [
    { draftKey: "finish", distanceKm: null },
    { draftKey: "late", distanceKm: 30 },
    { id: "saved-1", distanceKm: 10 },
    { draftKey: "tie-a", distanceKm: 20 },
    { draftKey: "tie-b", distanceKm: 20 },
  ];
  const saved = [{ id: "saved-1" }, { id: "n-a" }, { id: "n-b" }, { id: "n-late" }, { id: "n-finish" }];

  it("matches the server order: distance, then submission order, unknown distances last", () => {
    const ids = new Map<string, string>();
    collectSavedDraftIds(submitted, saved, ids);
    expect(Object.fromEntries(ids)).toEqual({ "tie-a": "n-a", "tie-b": "n-b", late: "n-late", finish: "n-finish" });
  });

  it("learns nothing when the counts differ", () => {
    const ids = new Map<string, string>();
    collectSavedDraftIds(submitted, saved.slice(1), ids);
    expect(ids.size).toBe(0);
  });

  it("adds the id without touching what was typed, and keeps the same key", () => {
    const ids = new Map([["k", "id-1"]]);
    const typed = [{ draftKey: "k", distanceKm: 12, name: "Col de la Forclaz" }, { draftKey: "other", distanceKm: 14, name: "" }];
    const next = withSavedDraftIds(typed, ids);
    expect(next).toEqual([{ ...typed[0], id: "id-1" }, typed[1]]);
    expect(getCoursePointKey(next[0], "x")).toBe(getCoursePointKey(typed[0], "x"));
    expect(withDraftKeys([{ id: "id-1" }, { id: "id-2" }], ids)).toEqual([{ id: "id-1", draftKey: "k" }, { id: "id-2" }]);
    const unchanged = [{ id: "id-2", distanceKm: 1 }];
    expect(withSavedDraftIds(unchanged, ids)).toBe(unchanged);
  });
});
