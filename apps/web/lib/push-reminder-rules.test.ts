import { describe, expect, it } from "vitest";

import {
  addDays,
  buildRaceResultReminderCopy,
  chunkArray,
  getReminderRaceName,
  isRaceResultReminderDue,
  isUnfinishedPlanReminderDue,
  limitReminders,
  parisDay,
  selectRaceResultPlans,
  type ReminderPlan,
} from "../../../supabase/functions/_shared/push-reminder-rules";

const buildPlan = (overrides: Partial<ReminderPlan> = {}, raceDate: string | null = "2027-04-17", distanceKm = 42): ReminderPlan => ({
  id: "plan-1",
  user_id: "user-1",
  name: "Mon plan",
  updated_at: "2027-04-10T08:00:00Z",
  race_id: "race-1",
  races: { name: "Tiken Trail", race_date: raceDate, distance_km: distanceKm, race_events: { name: "Tiken Event" } },
  ...overrides,
});

describe("scheduled push reminder rules", () => {
  it("asks for the race time from the day after the race and for three days only", () => {
    const at = (day: string) => new Date(`${day}T09:00:00Z`);
    expect(isRaceResultReminderDue(buildPlan(), at("2027-04-17"))).toBe(false);
    expect(isRaceResultReminderDue(buildPlan(), at("2027-04-18"))).toBe(true);
    expect(isRaceResultReminderDue(buildPlan(), at("2027-04-20"))).toBe(true);
    expect(isRaceResultReminderDue(buildPlan(), at("2027-04-21"))).toBe(false);
    expect(isRaceResultReminderDue(buildPlan({}, null), at("2027-04-18"))).toBe(false);
    expect(isRaceResultReminderDue(buildPlan({ race_id: null, races: null }), at("2027-04-18"))).toBe(false);
  });

  it("names the event when the format is only a distance", () => {
    const named = (name: string) =>
      getReminderRaceName(buildPlan({ races: { name, race_date: null, distance_km: 60, race_events: { name: "Tiken Event" } } }));
    expect(named("La Grande Traversée 60 km")).toBe("La Grande Traversée 60 km");
    expect(named("60 km")).toBe("Tiken Event");
  });

  it("leaves one more day to a hundred-kilometre race", () => {
    expect(isRaceResultReminderDue(buildPlan({}, "2027-04-17", 110), new Date("2027-04-18T09:00:00Z"))).toBe(false);
    expect(isRaceResultReminderDue(buildPlan({}, "2027-04-17", 110), new Date("2027-04-19T09:00:00Z"))).toBe(true);
  });

  it("asks once per runner, about the latest race without a result", () => {
    const now = new Date("2027-04-19T09:00:00Z");
    const plans = [
      buildPlan({ id: "saturday" }),
      buildPlan({ id: "sunday", race_id: "race-2" }, "2027-04-18"),
      buildPlan({ id: "answered", user_id: "user-2" }),
    ];
    expect(selectRaceResultPlans(plans, new Set(["user-2:race-1"]), now).map((plan) => plan.id)).toEqual(["sunday"]);
    expect(
      selectRaceResultPlans(plans, new Set(["user-1:race-2", "user-2:race-1"]), now).map((plan) => plan.id),
    ).toEqual(["saturday"]);
  });

  it("recalls an unfinished plan between one and seven days, and never after the race", () => {
    const plan = buildPlan();
    expect(isUnfinishedPlanReminderDue(plan, new Date("2027-04-11T07:00:00Z"))).toBe(false);
    expect(isUnfinishedPlanReminderDue(plan, new Date("2027-04-12T09:00:00Z"))).toBe(true);
    expect(isUnfinishedPlanReminderDue(plan, new Date("2027-04-17T07:00:00Z"))).toBe(false);
    expect(isUnfinishedPlanReminderDue(buildPlan({}, "2027-04-11"), new Date("2027-04-12T09:00:00Z"))).toBe(false);
    expect(isUnfinishedPlanReminderDue(buildPlan({ updated_at: "invalid" }), new Date())).toBe(false);
  });

  it("keeps the first reminder of a device and stops at the run limit", () => {
    const reminders = ["a", "b", "a", "c", "d"].map((token, index) => ({ expoPushToken: token, index }));
    expect(limitReminders(reminders).map((reminder) => reminder.index)).toEqual([0, 1, 3, 4]);
    expect(limitReminders(reminders, 2).map((reminder) => reminder.index)).toEqual([0, 1]);
  });

  it("counts days in France, across months and the summer time change", () => {
    expect(parisDay(new Date("2027-04-17T22:30:00Z"))).toBe("2027-04-18");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
  });

  it("splits long filters and names the race", () => {
    expect(chunkArray([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
    expect(buildRaceResultReminderCopy("fr", "La Balade de Dumnorix").title).toBe(
      "Alors, La Balade de Dumnorix, tu as mis combien ?",
    );
  });
});
