import { describe, expect, it } from "vitest";

import { rankLinkCandidates, significantWords, type LinkCandidateEvent } from "./season-request-link";

const event = (id: string, name: string, date: string, extra: Partial<LinkCandidateEvent> = {}): LinkCandidateEvent => ({
  id, name, location: "Gap", race_date: date, races: [{ race_date: date, distance_km: 20, is_live: true }], ...extra,
});
const request = { raceName: "Trail des Écureuils 2027", location: "Gap (05)", requestedDate: "2027-05-01" };

describe("season request link", () => {
  it("searches the words that identify a race", () => {
    expect(significantWords("Trail des Écureuils 2027 - Le Grand Col")).toEqual(["Écureuils", "Grand", "Col"]);
    expect(significantWords("Trail 2027")).toEqual([]);
  });

  it("puts the same name and edition first, whatever the accents", () => {
    const ranked = rankLinkCandidates([
      event("other", "Course du Lac", "2027-05-01"),
      event("old", "Trail des Écureuils", "2025-05-01"),
      event("match", "Trail des ecureuils", "2027-05-08"),
    ], request);
    expect(ranked.map(({ id }) => id)).toEqual(["match", "other", "old"]);
  });

  it("shows the distances of the closest edition only", () => {
    const [candidate] = rankLinkCandidates([event("a", "Écureuils", "2027-05-08", {
      races: [
        { race_date: "2026-05-08", distance_km: 60, is_live: true },
        { race_date: "2027-05-08", distance_km: "12", is_live: true },
        { race_date: "2027-05-08", distance_km: 42, is_live: true },
        { race_date: "2027-05-08", distance_km: 80, is_live: false },
      ],
    })], request);
    expect(candidate).toMatchObject({ date: "2027-05-08", distancesKm: [42, 12] });
  });
});
