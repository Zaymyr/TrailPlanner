import { describe, expect, it } from "vitest";

import {
  buildLivretParkingBlocks,
  buildLivretShuttleBlocks,
  formatLivretDays,
  formatLivretTimeRange,
  LIVRET_ACCESS_FORMAT_COPY,
  summarizeLivretParkings,
  type LivretParkingInput,
  type LivretShuttleLineInput,
} from "./livret-access-format";

const parking = (overrides: Partial<LivretParkingInput> = {}): LivretParkingInput => ({
  id: "parking-village",
  name: "Parking du village",
  location: { label: "Village, Saint-Vincent-sur-Oust", googleMapsUrl: "https://maps.example/village" },
  capacity: 1500,
  paid: null,
  note: "Grands champs à côté du village.",
  ...overrides,
});

const shuttle = (overrides: Partial<LivretShuttleLineInput> = {}): LivretShuttleLineInput => ({
  id: "navette-collet",
  from: { label: "Allevard centre", googleMapsUrl: "https://maps.example/allevard" },
  to: { label: "Collet d’Allevard", googleMapsUrl: "https://maps.example/collet" },
  days: ["2027-06-12"],
  startTime: "08:00",
  endTime: null,
  frequencyMinutes: null,
  bookingUrl: null,
  free: false,
  note: "7 € par personne.",
  ...overrides,
});

describe("livret access format", () => {
  it("formats a time range, a start only, an end only, or nothing", () => {
    expect(formatLivretTimeRange("08:00", "18:00")).toBe("08:00–18:00");
    expect(formatLivretTimeRange("08:00", null)).toBe("Dès 08:00");
    expect(formatLivretTimeRange(null, "18:00")).toBe("Jusqu’à 18:00");
    expect(formatLivretTimeRange(null, null)).toBeNull();
  });

  it("formats edition days as short French dates", () => {
    expect(formatLivretDays(["2027-06-12", "2027-06-13"])).toBe("sam. 12 juin · dim. 13 juin");
    expect(formatLivretDays(["nope"])).toBeNull();
  });

  it("summarizes parkings with a single name or a count, plus the total capacity", () => {
    expect(summarizeLivretParkings([parking()])).toBe("Parking du village · 1\u202f500 places");
    expect(summarizeLivretParkings([parking(), parking({ id: "b", capacity: null })])).toBe("2 parkings · 1\u202f500 places");
  });

  it("builds a parking block with its own labelled Maps action and no raw URL in the text", () => {
    const [block] = buildLivretParkingBlocks([parking({ paid: true })]);
    expect(block!.title).toBe("Parking du village");
    expect(block!.rows).toEqual([
      { kind: "address", value: "Village, Saint-Vincent-sur-Oust" },
      { kind: "capacity", value: "1\u202f500 places" },
      { kind: "price", value: "Payant" },
    ]);
    expect(block!.actions).toEqual([{ key: "maps", kind: "maps", label: "Ouvrir dans Maps", ariaLabel: "Ouvrir dans Maps - Parking du village", url: "https://maps.example/village" }]);
  });

  it("formats the blocks in English with the given labels", () => {
    const english = { ...LIVRET_ACCESS_FORMAT_COPY, capacity: "{count} spaces", shuttlePaid: "Paid", fromTime: "From {time}" };
    expect(buildLivretParkingBlocks([parking()], english, "en")[0]!.rows[1]).toEqual({ kind: "capacity", value: "1,500 spaces" });
    expect(buildLivretShuttleBlocks([shuttle()], english, "en")[0]!.rows.map((row) => row.value)).toEqual(["Sat, Jun 12", "From 08:00", "Paid"]);
  });

  it("keeps the days, a lone start time and a paid shuttle", () => {
    const [block] = buildLivretShuttleBlocks([shuttle({ bookingUrl: "https://book.example" })]);
    expect(block!.title).toBe("Allevard centre → Collet d’Allevard");
    expect(block!.rows.map((row) => row.value)).toEqual(["sam. 12 juin", "Dès 08:00", "Payante"]);
    expect(block!.actions.map((action) => action.key)).toEqual(["booking", "from", "to"]);
  });
});
