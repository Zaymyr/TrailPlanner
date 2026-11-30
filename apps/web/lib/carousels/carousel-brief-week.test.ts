import { describe, expect, it } from "vitest";

import { BRIEF_TIMELINE_MAX, buildBriefSnapshot, buildClosingSlide, buildGaps, buildStationsSlide, formatCutoff, isPaidLivretEntitlement, selectBriefPalette, type BriefInput } from "./carousel-brief";
import { formatWeekRange, isoWeekNumber } from "./carousel-format";
import {
  buildWeekRows,
  buildWeekSnapshot,
  eventDaysLabel,
  isListedFormat,
  LIST_ROWS_MAX,
  paginateWeek,
  PLANK_DISTANCES_MAX,
  plankCotes,
  ROW_TILES_MAX,
  selectWeekEvents,
  WEEK_LIST_BOTTOM_MARGIN,
  WEEK_LIST_HEIGHT,
  weekDensity,
  weekListHeight,
  type WeekEvent,
} from "./carousel-week";

const station = (km: number, cutoffTime: string | null = null, water = true, solid = true) => ({ name: `Ravito ${km}`, km, waterAvailable: water, solidAvailable: solid, cutoffTime });

const brief = (overrides: Partial<BriefInput> = {}): BriefInput => ({
  eventName: "Asics SaintéLyon",
  raceTitle: "SaintéLyon 80 km",
  shortLabel: "SAINTÉLYON 80 KM",
  raceDate: "2026-11-28",
  distanceKm: 80,
  elevationGainM: 2_500,
  stations: [station(17, "04:00"), station(46, "9h30", true, false)],
  finishCutoffTime: null,
  nightStart: true,
  livret: { available: false, equipment: true, bibPickup: true, access: true, services: false },
  ...overrides,
});

describe("le brief", () => {
  it("uses the night palette for a night start, else the day one", () => {
    expect(selectBriefPalette(true)).toBe("night");
    expect(buildBriefSnapshot(brief({ nightStart: false })).palette).toBe("day");
  });

  it("shows the cutoffs when the organizer gave them", () => {
    const slide = buildStationsSlide(brief());
    expect(slide.kind).toBe("cutoffs");
    expect(slide.rows.map((row) => [row.kmLabel, row.big])).toEqual([["KM 17", "04:00"], ["KM 46", "09:30"]]);
    expect(slide.rows[1].chips).toEqual([{ text: "EAU SEULEMENT", tone: "warn" }]);
    expect(formatCutoff("7h05")).toBe("07:05");
  });

  it("falls back to « Les ravitos » with the distance between them", () => {
    const slide = buildStationsSlide(brief({ distanceKm: 66.6, stations: [station(16.2), station(30.2), station(53.9)] }));
    expect(slide.kind).toBe("ravitos");
    expect(slide.rows[0]).toMatchObject({ kmLabel: "KM", big: "16,2" });
    expect(slide.gaps?.map((gap) => gap.text)).toEqual(["16,2 KM", "14 KM", "23,7 KM", "12,7 KM"]);
    expect(slide.gaps?.map((gap) => gap.longest)).toEqual([false, false, true, false]);
    expect(slide.finishKm).toBe("66,6");
    expect(slide.lead).toBe("3 ravitos sur 66,6 km, solide et eau à chacun. Le plus long tronçon en autonomie\u00A0: 23,7 km.");
    // The cutoffs slide keeps its tickets.
    expect(buildStationsSlide(brief()).gaps).toBeNull();
  });

  it("shows service chips only when they tell aid stations apart", () => {
    const same = buildStationsSlide(brief({ stations: [station(10), station(20)] }));
    expect(same.rows.every((row) => row.chips.length === 0)).toBe(true);
    const mixed = buildStationsSlide(brief({ stations: [station(10), station(20, null, true, false)] }));
    expect(mixed.rows[1].chips).toEqual([{ text: "EAU SEULEMENT", tone: "warn" }]);
    expect(mixed.rows[0].chips).toEqual([{ text: "SOLIDE", tone: "ok" }, { text: "EAU", tone: "ok" }]);
    expect(mixed.lead).toBe("2 ravitos sur 80 km. Le plus long tronçon en autonomie\u00A0: 60 km.");
    expect(buildStationsSlide(brief({ stations: [station(10)] })).lead).toContain("1 ravito sur 80 km, avec solide et eau.");
  });

  it("keeps the ticket list beyond the timeline capacity", () => {
    const stations = Array.from({ length: BRIEF_TIMELINE_MAX + 1 }, (_, index) => station(10 * (index + 1)));
    const slide = buildStationsSlide(brief({ stations }));
    expect(slide.gaps).toBeNull();
    expect(slide.density).toBe("medium");
    expect(buildGaps([10, 20], 30).map((gap) => gap.longest)).toEqual([true, false, false]);
  });

  it("counts only a paid livret (Stripe or bank transfer), never an admin or complimentary grant", () => {
    const right = { tier: "complete", status: "active", source: "stripe" };
    expect(isPaidLivretEntitlement(right)).toBe(true);
    expect(isPaidLivretEntitlement({ ...right, source: "manual_payment", tier: "essential" })).toBe(true);
    for (const source of ["admin", "complimentary", "legacy_admin", "system"]) expect(isPaidLivretEntitlement({ ...right, source })).toBe(false);
    expect(isPaidLivretEntitlement({ ...right, tier: "visibility" })).toBe(false);
    expect(isPaidLivretEntitlement({ ...right, status: "revoked" })).toBe(false);
  });

  it("promotes the livret only when the organizer bought it, else the plan de course", () => {
    expect(buildClosingSlide(brief().livret).kind).toBe("plan");
    const livret = buildClosingSlide({ available: true, equipment: true, bibPickup: false, access: true, services: false });
    expect(livret.kind).toBe("livret");
    expect(livret.signs.map((sign) => sign.title)).toEqual(["Matériel", "Course", "Accès"]);
  });

  it("dates the cover absolutely, never « J−8 »", () => {
    const snapshot = buildBriefSnapshot(brief());
    expect(snapshot.cover.eyebrow).toBe("ASICS SAINTÉLYON · 28 NOV.");
    expect(JSON.stringify(snapshot)).not.toMatch(/J\s*[-−]\s*\d/);
    expect(snapshot.cover.third).toEqual({ value: "2", label: "BARRIÈRES" });
    expect(snapshot.cover.dplus).toMatch(/^2\s500$/);
    expect(buildBriefSnapshot(brief({ elevationGainM: 0 })).cover.dplus).toBeNull();
  });
});

const format = (raceId: string, date: string, distanceKm: number, name = `${distanceKm} km`, elevationGainM: number | null = 500) =>
  ({ raceId, name, date, distanceKm, elevationGainM, participationMode: "solo" });

const events: WeekEvent[] = [
  { eventId: "e1", name: "SaintéLyon", location: "Rhône", formats: [format("a", "2026-11-28", 160), format("b", "2026-11-28", 80), format("c", "2026-11-28", 46), format("r", "2026-11-28", 80, "Relais 4")] },
  { eventId: "e2", name: "Chiang Mai by UTMB", location: "Thaïlande", abroad: true, formats: [format("d", "2026-11-28", 57), format("e", "2026-11-29", 20)] },
  { eventId: "e3", name: "Boucles de l'Oison", location: "Eure (27)", formats: [format("f", "2026-11-29", 15), format("w", "2026-11-29", 10, "Marche nordique")] },
  { eventId: "e4", name: "Hors semaine", location: null, formats: [format("g", "2026-12-01", 30)] },
];

const manyEvents = (count: number): WeekEvent[] => Array.from({ length: count }, (_, index) => ({
  eventId: `m${index}`, name: `Course ${index}`, location: null, formats: [format(`r${index}`, "2026-11-28", 20 + index)],
}));

describe("la semaine qui vient", () => {
  it("excludes relays, duos, teams and walks", () => {
    expect(isListedFormat(format("x", "2026-11-28", 20, "Duo des neiges"))).toBe(false);
    expect(isListedFormat({ ...format("x", "2026-11-28", 20), participationMode: "relay" })).toBe(false);
    expect(isListedFormat(format("x", "2026-11-28", 20, "Trail des crêtes"))).toBe(true);
  });

  it("keeps the Monday-Sunday races, France first, then most formats", () => {
    const selected = selectWeekEvents(events, "2026-11-23");
    expect(selected.map((event) => event.eventId)).toEqual(["e1", "e3", "e2"]);
    expect(selected[0].formats.map((entry) => entry.raceId)).toEqual(["a", "b", "c"]);
    // A foreign event with more formats still comes after every French one.
    const abroadFirst: WeekEvent[] = [
      { eventId: "u", name: "Oman by UTMB", location: "Oman", abroad: true, formats: [format("u1", "2026-11-26", 154), format("u2", "2026-11-27", 50), format("u3", "2026-11-28", 32)] },
      { eventId: "f", name: "Trail du Loup Blanc", location: "Creuse (23)", formats: [format("f1", "2026-11-28", 120)] },
    ];
    expect(selectWeekEvents(abroadFirst, "2026-11-23").map((event) => event.eventId)).toEqual(["f", "u"]);
  });

  it("lists an event once, with its days and every distance on one line", () => {
    const rows = buildWeekRows(selectWeekEvents(events, "2026-11-23"));
    expect(rows.map((row) => [row.name, row.days])).toEqual([
      ["SaintéLyon", "SAM. 28 NOV."],
      ["Boucles de l'Oison", "DIM. 29 NOV."],
      ["Chiang Mai by UTMB", "SAM. 28 + DIM. 29 NOV."],
    ]);
    expect(rows[0].tiles[0]).toEqual({ km: "160 KM", dplus: "D+ 500 M" });
    expect(rows[2].tiles.map((tile) => tile.km)).toEqual(["57 KM", "20 KM"]);
    expect(eventDaysLabel(["2026-12-04", "2026-12-06", "2026-12-05"])).toBe("VEN. 4 → DIM. 6 DÉC.");
    expect(eventDaysLabel(["2026-11-30", "2026-12-01"])).toBe("LUN. 30 NOV. + MAR. 1 DÉC.");
  });

  it("shows a distance once and caps the tiles of a row", () => {
    const loaded: WeekEvent = {
      eventId: "big", name: "Grand Trail", location: null,
      formats: [...Array.from({ length: 9 }, (_, index) => format(`g${index}`, "2026-11-28", 100 - index * 10)), format("twin", "2026-11-29", 100)],
    };
    const [row] = buildWeekRows(selectWeekEvents([loaded], "2026-11-23"));
    expect(row.tiles).toHaveLength(ROW_TILES_MAX);
    expect(row.tiles.filter((tile) => tile.km === "100 KM")).toHaveLength(1);
    expect(row.moreTiles).toBe(9 - ROW_TILES_MAX);
  });

  it("caps the list deterministically and counts the overflow", () => {
    const { rows, density, more } = paginateWeek(selectWeekEvents(manyEvents(9), "2026-11-23"));
    expect(rows).toHaveLength(LIST_ROWS_MAX);
    expect(density).toBe("compact");
    expect(more).toBe(9 - LIST_ROWS_MAX);
    // The cover and the list show the same races, in the same order.
    const snapshot = buildWeekSnapshot(manyEvents(5), "2026-11-23");
    expect(snapshot?.rows.map((row) => row.name)).toEqual(snapshot?.planks.map((plank) => plank.name));
    expect(snapshot?.more).toBe(0);
  });

  it("keeps every density inside the list height, above the footer safe margin", () => {
    expect([1, 3, 4, 5, 6, 7].map(weekDensity)).toEqual(["tall", "tall", "regular", "regular", "compact", "compact"]);
    for (let count = 1; count <= LIST_ROWS_MAX; count += 1) {
      expect(weekListHeight(count, weekDensity(count), 0)).toBeLessThanOrEqual(WEEK_LIST_HEIGHT);
    }
    expect(weekListHeight(LIST_ROWS_MAX, "compact", 3)).toBeLessThanOrEqual(WEEK_LIST_HEIGHT);
    expect(WEEK_LIST_BOTTOM_MARGIN).toBeGreaterThanOrEqual(120);
  });

  it("builds the cover planks and the week range", () => {
    const snapshot = buildWeekSnapshot(events, "2026-11-23");
    expect(snapshot?.range).toBe("23–29 NOV.");
    expect(snapshot?.planks[0]).toEqual({ name: "SaintéLyon", cotes: "160 · 80 · 46 KM · RHÔNE", more: 0, side: "right" });
    expect(snapshot?.subtitle).toBe("SEMAINE 48 · 3 COURSES · TOUT SE JOUE LE WEEK-END");
    expect(buildWeekSnapshot([], "2026-11-23")).toBeNull();
    expect(formatWeekRange("2026-11-30", "2026-12-06")).toBe("30 NOV.–6 DÉC.");
    expect(isoWeekNumber("2026-11-23")).toBe(48);
  });

  it("never lists more distances on a plank than it can hold", () => {
    const distances = (count: number): WeekEvent => ({
      eventId: "p", name: "Hivernale", location: "Aveyron (12)",
      formats: Array.from({ length: count }, (_, index) => format(`p${index}`, "2026-11-28", 70 - index * 8)),
    });
    expect(plankCotes(distances(PLANK_DISTANCES_MAX))).toEqual({ cotes: "70 · 62 · 54 · 46 KM", more: 0 });
    expect(plankCotes(distances(8))).toEqual({ cotes: "70 · 62 · 54 KM", more: 5 });
  });
});
