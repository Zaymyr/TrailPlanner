import { describe, expect, it, vi } from "vitest";

import { DEMO_EDITION_ID, DEMO_EVENT_ID, isDemoRaceEventId, moveDemoRaceToDay, parisIsoDay, shiftBibPickupSlots, shiftProgrammeDates } from "./demo-race-refresh";

const config = { supabaseUrl: "https://db.example", supabaseServiceRoleKey: "service" } as never;
const RACES = [{ id: "race-a", race_date: "2026-11-18" }, { id: "race-b", race_date: "2026-11-18" }];

function supabaseStub(state: { start: string; end: string; year?: number; races: typeof RACES; programme: unknown }) {
  const writes: Array<{ path: string; body: unknown }> = [];
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace("https://db.example/rest/v1/", "");
    if (init?.method === "PATCH") {
      writes.push({ path: path.split("?")[0]!, body: JSON.parse(String(init.body)) });
      return new Response(null, { status: 204 });
    }
    if (path.startsWith("race_event_editions")) {
      return Response.json([{ id: DEMO_EDITION_ID, event_id: DEMO_EVENT_ID, edition_year: state.year ?? Number(state.start.slice(0, 4)), start_date: state.start, end_date: state.end }]);
    }
    if (path.startsWith("races")) return Response.json(state.races);
    return Response.json([{ organizer_details: { dateRange: { endDate: state.end }, programme: state.programme } }]);
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, writes };
}

describe("demo race refresh", () => {
  it("uses the French calendar day", () => {
    expect(parisIsoDay(new Date("2026-11-18T23:30:00Z"))).toBe("2026-11-19");
    expect(parisIsoDay(new Date("2026-07-01T21:30:00Z"))).toBe("2026-07-01");
    expect(parisIsoDay(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
  });

  it("moves only dated programme entries", () => {
    expect(shiftProgrammeDates([{ id: "a", date: "2026-11-15" }, { id: "b", date: null }], "2026-11-19"))
      .toEqual([{ id: "a", date: "2026-11-19" }, { id: "b", date: null }]);
    expect(shiftProgrammeDates(null, "2026-11-19")).toBeNull();
  });

  it("widens the edition, moves the formats, narrows the edition, then moves the programme", async () => {
    const { fetchImpl, writes } = supabaseStub({ start: "2026-11-18", end: "2026-11-18", races: RACES, programme: [{ id: "village", date: "2026-11-18" }] });

    const result = await moveDemoRaceToDay(config, "2026-11-19", fetchImpl);

    expect(result).toEqual({ day: "2026-11-19", raceIds: ["race-a", "race-b"], moved: true });
    expect(writes).toEqual([
      { path: "race_event_editions", body: { start_date: "2026-11-18", end_date: "2026-11-19" } },
      { path: "races", body: { race_date: "2026-11-19" } },
      { path: "race_event_editions", body: { edition_year: 2026, start_date: "2026-11-19", end_date: "2026-11-19" } },
      { path: "race_events", body: { organizer_details: { dateRange: { endDate: "2026-11-18" }, programme: [{ id: "village", date: "2026-11-19" }] } } },
    ]);
  });

  it("moves the edition year with the start date on 1 January", async () => {
    const lastDay = RACES.map((race) => ({ ...race, race_date: "2026-12-31" }));
    const { fetchImpl, writes } = supabaseStub({ start: "2026-12-31", end: "2026-12-31", races: lastDay, programme: null });

    await moveDemoRaceToDay(config, "2027-01-01", fetchImpl);

    expect(writes).toEqual([
      { path: "race_event_editions", body: { start_date: "2026-12-31", end_date: "2027-01-01" } },
      { path: "races", body: { race_date: "2027-01-01" } },
      { path: "race_event_editions", body: { edition_year: 2027, start_date: "2027-01-01", end_date: "2027-01-01" } },
    ]);
  });

  it("repairs an edition year left behind by an earlier failed run", async () => {
    const today = RACES.map((race) => ({ ...race, race_date: "2027-01-01" }));
    const { fetchImpl } = supabaseStub({ start: "2027-01-01", end: "2027-01-01", year: 2026, races: today, programme: null });

    await expect(moveDemoRaceToDay(config, "2027-01-01", fetchImpl)).resolves.toMatchObject({ moved: true });
  });

  // Shape of the production demo event on 2026-11-29: two locations whose slots were still on the seed days
  // 2027-09-26 / 2027-09-27, shown as « Dim. 26 sept. » in the Livret of a race held on 29/11.
  it("moves the bib pickup slots so the last pickup day is the race day, keeping the eve on the eve", () => {
    const bibPickup = {
      note: "Retrait par un tiers possible.",
      locations: [
        { location: "Salle du Criou", slots: [{ date: "2027-09-26", startTime: "10:00", endTime: "13:00" }, { date: "2027-09-26", startTime: "15:00", endTime: "20:00" }, { date: "2027-09-27", startTime: "06:30", endTime: "08:30" }, { date: null, startTime: "10:00" }] },
        { location: "Maison de la Montagne", slots: [{ date: "2027-09-26", startTime: "10:00", endTime: "18:00" }] },
        { location: "Sans créneau" },
      ],
    };

    expect(shiftBibPickupSlots(bibPickup, "2026-11-29")).toEqual({
      note: "Retrait par un tiers possible.",
      locations: [
        { location: "Salle du Criou", slots: [{ date: "2026-11-28", startTime: "10:00", endTime: "13:00" }, { date: "2026-11-28", startTime: "15:00", endTime: "20:00" }, { date: "2026-11-29", startTime: "06:30", endTime: "08:30" }, { date: null, startTime: "10:00" }] },
        { location: "Maison de la Montagne", slots: [{ date: "2026-11-28", startTime: "10:00", endTime: "18:00" }] },
        { location: "Sans créneau" },
      ],
    });
    // A single pickup day becomes the race day: the rule cannot tell an eve-only pickup apart.
    expect(shiftBibPickupSlots({ locations: [{ slots: [{ date: "2027-09-26" }] }] }, "2026-11-29"))
      .toEqual({ locations: [{ slots: [{ date: "2026-11-29" }] }] });
    const shifted = shiftBibPickupSlots(bibPickup, "2026-11-29");
    expect(shiftBibPickupSlots(shifted, "2026-11-29")).toBe(shifted);
    expect(shiftBibPickupSlots({ locations: [] }, "2026-11-29")).toEqual({ locations: [] });
    expect(shiftBibPickupSlots(null, "2026-11-29")).toBeNull();
  });

  it("crosses month and year boundaries when moving bib pickup slots", () => {
    expect(shiftBibPickupSlots({ locations: [{ slots: [{ date: "2026-12-30" }, { date: "2026-12-31" }] }] }, "2027-03-01"))
      .toEqual({ locations: [{ slots: [{ date: "2027-02-28" }, { date: "2027-03-01" }] }] });
  });

  it("moves stale bib pickup slots even when the edition, formats and programme are already on today", async () => {
    const today = RACES.map((race) => ({ ...race, race_date: "2026-11-29" }));
    const writes: Array<{ path: string; body: unknown }> = [];
    const details = {
      programme: [{ id: "village", date: "2026-11-29" }],
      bibPickup: { locations: [{ location: "Salle du Criou", slots: [{ date: "2027-09-26", startTime: "15:00" }, { date: "2027-09-27", startTime: "06:30" }] }] },
    };
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("https://db.example/rest/v1/", "");
      if (init?.method === "PATCH") {
        writes.push({ path: path.split("?")[0]!, body: JSON.parse(String(init.body)) });
        return new Response(null, { status: 204 });
      }
      if (path.startsWith("race_event_editions")) return Response.json([{ id: DEMO_EDITION_ID, event_id: DEMO_EVENT_ID, edition_year: 2026, start_date: "2026-11-29", end_date: "2026-11-29" }]);
      if (path.startsWith("races")) return Response.json(today);
      return Response.json([{ organizer_details: details }]);
    });

    await expect(moveDemoRaceToDay(config, "2026-11-29", fetchImpl as unknown as typeof fetch)).resolves.toMatchObject({ moved: true });
    expect(writes.at(-1)).toEqual({
      path: "race_events",
      body: {
        organizer_details: {
          programme: [{ id: "village", date: "2026-11-29" }],
          bibPickup: { locations: [{ location: "Salle du Criou", slots: [{ date: "2026-11-28", startTime: "15:00" }, { date: "2026-11-29", startTime: "06:30" }] }] },
        },
      },
    });
  });

  it("identifies only the demo event", () => {
    expect(isDemoRaceEventId(DEMO_EVENT_ID)).toBe(true);
    expect(isDemoRaceEventId("other-event")).toBe(false);
    expect(isDemoRaceEventId(null)).toBe(false);
  });

  it("writes nothing when the demo is already on today", async () => {
    const today = RACES.map((race) => ({ ...race, race_date: "2026-11-19" }));
    const { fetchImpl, writes } = supabaseStub({ start: "2026-11-19", end: "2026-11-19", races: today, programme: [{ id: "village", date: "2026-11-19" }] });

    await expect(moveDemoRaceToDay(config, "2026-11-19", fetchImpl)).resolves.toMatchObject({ moved: false });
    expect(writes).toEqual([]);
  });

  it("refuses an edition that does not belong to the demo event", async () => {
    const fetchImpl = vi.fn(async () => Response.json([{ id: DEMO_EDITION_ID, event_id: "other-event", start_date: "2026-11-18", end_date: "2026-11-18" }]));
    await expect(moveDemoRaceToDay(config, "2026-11-19", fetchImpl as unknown as typeof fetch)).rejects.toThrow("Demo edition not found");
  });
});
