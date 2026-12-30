import { rankNearbyRaces } from "@trailplanner/shared";
import { describe, expect, it } from "vitest";

import { getRacebookGearItemKey } from "../../mobile/lib/racebookGearItemKey";
import {
  buildFuelingReminderCopy,
  buildGearReminderCopy,
  buildNextRaceReminderCopy,
  buildSeasonReadyReminderCopy,
  DEMO_EVENT_ID,
  isSeasonReadyDue,
  selectSeasonReadyUsers,
  getRequiredGearItemKey,
  type NextRaceCandidate,
  pickMiddleFormat,
  pickNextRace,
  readRequiredGearKeys,
  selectPastEventInterests,
} from "../../../supabase/functions/_shared/push-race-calendar-rules";
import { isIncompletePlan } from "../../../supabase/functions/_shared/push-reminder-rules";

const gear = (label: string, extra: Record<string, unknown> = {}) => ({ id: label.toLowerCase(), label, required: true, ...extra });

const publication = (eventItems: unknown[], raceItems: unknown[], weatherPlan = "normal", equipment = true) => ({
  modules: { equipment },
  raceRow: {
    organizer_details: { mandatoryEquipment: { items: raceItems } },
    race_events: { organizer_details: { mandatoryEquipment: { items: eventItems, weatherPlan } } },
  },
});

describe("race calendar reminders", () => {
  it("counts the mandatory items of the published Livret once, common and format lists merged", () => {
    const items = [gear("Sifflet"), gear("Bâtons", { required: false }), gear("Gants", { cold: true })];
    expect(readRequiredGearKeys(publication(items, [gear("Sifflet"), gear("Frontale")]))).toEqual([
      "required:id:sifflet",
      "required:id:frontale",
    ]);
    expect(readRequiredGearKeys(publication(items, [], "cold"))).toContain("required:id:gants");
    expect(readRequiredGearKeys(publication(items, [], "normal", false))).toEqual([]);
    expect(readRequiredGearKeys(null)).toEqual([]);
  });

  it("uses the same item keys as the app", () => {
    for (const item of [{ id: "cup", label: "Gobelet" }, { id: null, label: "  Veste  imperméable À capuche " }]) {
      expect(getRequiredGearItemKey(item)).toBe(getRacebookGearItemKey("required", item));
    }
  });

  it("picks the same race as the list of the app", () => {
    const reference = { eventId: "run", distanceKm: 40, elevationGainM: 1500, latitude: 46.9, longitude: 4.1 };
    const candidates: NextRaceCandidate[] = Array.from({ length: 80 }, (_, index) => ({
      raceId: `race-${index}`,
      eventId: index % 9 === 0 ? "run" : `event-${index}`,
      raceDate: `2027-0${(index % 8) + 1}-10`,
      distanceKm: 10 + ((index * 7) % 80),
      elevationGainM: (index * 137) % 4000,
      latitude: 44.5 + ((index * 13) % 50) / 10,
      longitude: 1.5 + ((index * 29) % 50) / 10,
    }));
    for (let start = 0; start < candidates.length; start += 10) {
      const batch = candidates.slice(start, start + 30);
      const picked = pickNextRace(reference, batch);
      const [expected] = rankNearbyRaces(reference, batch, 1);
      expect(picked?.raceId).toBe(expected?.raceId);
      if (expected) expect(picked?.awayKm).toBeCloseTo(expected.awayKm, 6);
    }
    expect(pickNextRace(reference, [])).toBeNull();
  });

  it("suggests a race once per runner, for the latest event and the format they prepared", () => {
    const interest = (userId: string, eventId: string, raceDate: string, raceId: string | null) =>
      ({ userId, eventId, raceDate, raceId });
    const selected = selectPastEventInterests([
      interest("u1", "bibracte", "2026-11-15", null),
      interest("u1", "bibracte", "2026-11-14", "vergobrets"),
      interest("u1", "older", "2026-11-01", "older-race"),
      interest("u2", "bibracte", "2026-11-15", null),
      interest("u3", "bibracte", "2026-11-15", "mines"),
      interest("u4", "bibracte", "2026-11-14", "vergobrets"),
      interest("u4", "bibracte", "2026-11-15", null),
    ], new Set(["u3"]));
    expect(selected.map(({ userId, raceId }) => [userId, raceId])).toEqual([
      ["u1", "vergobrets"],
      ["u2", null],
      ["u4", "vergobrets"],
    ]);
  });

  it("takes the format of middle effort for an event only marked as a favorite", () => {
    const formats = [184, 13, 35, 63, 97].map((distanceKm) => ({
      eventId: "bibracte", distanceKm, elevationGainM: distanceKm * 30, latitude: 47, longitude: 4,
    }));
    expect(pickMiddleFormat(formats)?.distanceKm).toBe(63);
    expect(pickMiddleFormat([])).toBeNull();
  });

  it("detects a plan without any product", () => {
    expect(isIncompletePlan(null)).toBe(true);
    expect(isIncompletePlan({ startSupplies: [], aidStations: [{ supplies: [] }, null, {}] })).toBe(true);
    expect(isIncompletePlan({ aidStations: [{ supplies: [{ productId: "gel" }] }] })).toBe(false);
  });

  it("writes real numbers, singular and plural", () => {
    expect(buildGearReminderCopy("fr", "Tiken Trail", 4, "2027-04-14", "2027-04-17")).toEqual({
      title: "Il te reste 4 objets à cocher",
      body: "Tiken Trail, c’est dans 3 jours. Vérifie ton matériel obligatoire tant que tu peux encore compléter ton sac.",
    });
    expect(buildGearReminderCopy("fr", "Tiken Trail", 1, "2027-04-14", "2027-04-17").title).toBe("Il te reste 1 objet à cocher");
    expect(buildFuelingReminderCopy("fr", "Tiken Trail", "2027-03-27", "2027-04-17").body).toContain("dans 3 semaines.");
    expect(buildFuelingReminderCopy("en", "Tiken Trail", "2027-04-09", "2027-04-17").body).toContain("1 week away");
    expect(
      buildNextRaceReminderCopy(
        "fr",
        { eventName: "Goat Trail", distanceKm: 42.2, raceDate: "2027-06-06", awayKm: 34.7 },
        "Tiken Trail",
      ).body,
    ).toBe("Goat Trail, 42 km, le 6 juin. C’est à 35 km de Tiken Trail.");
  });
});

describe("season ready message", () => {
  it("leaves three days after the release, for two weeks", () => {
    expect(isSeasonReadyDue("2027-01-01")).toBe(false);
    expect(isSeasonReadyDue("2027-01-02")).toBe(true);
    expect(isSeasonReadyDue("2027-01-16")).toBe(true);
    expect(isSeasonReadyDue("2027-01-17")).toBe(false);
  });
  it("goes once to each runner with a real race, never for the demo alone", () => {
    expect(
      selectSeasonReadyUsers([
        { userId: "a", eventId: "e1" },
        { userId: "a", eventId: "e2" },
        { userId: "b", eventId: DEMO_EVENT_ID },
        { userId: "c", eventId: null },
      ]),
    ).toEqual(["a"]);
  });
  it("speaks both languages", () => {
    expect(buildSeasonReadyReminderCopy("fr").title).toBe("Ta saison de trail est prête");
    expect(buildSeasonReadyReminderCopy("en").title).toBe("Your trail season is ready");
  });
});
