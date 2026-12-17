import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { filterCommandItems } from "../../../../components/ui/command-palette-filter";
import type { OrganizerModuleId } from "../completion";
import { organizerFieldAnchor } from "./field-anchor";
import { buildOrganizerFieldSearch, EVENT_SEARCH_GROUP, ORGANIZER_FIELD_SEARCH_ENTRIES } from "./field-search-index";

const ALL_EVENT_MODULES = new Set<OrganizerModuleId>(["event", "equipment", "bibPickup", "access", "services", "branding", "sponsors"]);
const ALL_FORMAT_MODULES = new Set<OrganizerModuleId>(["formats", "equipment", "bibPickup", "access", "aidStations", "awards"]);

const search = (options: Partial<Parameters<typeof buildOrganizerFieldSearch>[0]> = {}) =>
  buildOrganizerFieldSearch({
    eventTabId: "event",
    eventModules: ALL_EVENT_MODULES,
    formats: [
      { tabId: "group-ultra", name: "Ultra des Druides", modules: ALL_FORMAT_MODULES },
      { tabId: "group-trail", name: "Trail des Menhirs", modules: ALL_FORMAT_MODULES },
    ],
    ...options,
  });

describe("organizerFieldAnchor", () => {
  it("ignores case, accents and punctuation", () => {
    expect(organizerFieldAnchor("Barrière horaire")).toBe("barriere-horaire");
    expect(organizerFieldAnchor("En cas d’urgence")).toBe("en-cas-d-urgence");
    expect(organizerFieldAnchor("D+ (m)")).toBe("d-m");
  });
});

describe("buildOrganizerFieldSearch", () => {
  it("ranks the cutoff of the named format first for an accent-free query", () => {
    const { items, targets } = search();
    const [first] = filterCommandItems(items, "barriere horaire druides");
    expect(first?.label).toBe("Barrière horaire finale");
    expect(targets.get(first!.id)).toEqual({
      fieldKey: "finish-cutoff",
      tabId: "group-ultra",
      module: "aidStations",
      anchors: ["barriere-finale"],
    });
  });

  it("lists event parameters once and format parameters once per format", () => {
    const { items } = search();
    expect(items.filter((item) => item.label === "Site officiel")).toHaveLength(1);
    expect(items.filter((item) => item.label === "Nom du format")).toHaveLength(2);
    expect(items.filter((item) => item.label === "Parkings").map((item) => item.group)).toEqual([
      EVENT_SEARCH_GROUP,
      "Format · Ultra des Druides",
      "Format · Trail des Menhirs",
    ]);
  });

  it("leaves out modules disabled for a tab", () => {
    const { items } = search({
      eventModules: new Set<OrganizerModuleId>(["event"]),
      formats: [{ tabId: "group-ultra", name: "Ultra des Druides", modules: new Set<OrganizerModuleId>(["formats"]) }],
    });
    expect(items.some((item) => item.label === "Sponsors")).toBe(false);
    expect(items.some((item) => item.label === "Barrière horaire finale")).toBe(false);
    expect(items.some((item) => item.label === "Distance")).toBe(true);
  });

  it("lists the loaded aid stations of the active format with their cutoff as target", () => {
    const { items, targets } = search({
      activeFormat: { tabId: "group-ultra", name: "Ultra des Druides", stations: [{ key: "st-1", name: "Col du Gui", distanceKm: 23.5 }] },
    });
    const [station] = filterCommandItems(items, "col du gui");
    expect(station?.hint).toBe("km 23,5");
    expect(station?.group).toBe("Ravitos · Ultra des Druides");
    expect(targets.get(station!.id)).toMatchObject({ tabId: "group-ultra", module: "aidStations", stationKey: "st-1", anchors: ["barriere-horaire"] });
  });
});

describe("ORGANIZER_FIELD_SEARCH_ENTRIES", () => {
  const sources = [
    "app/organizer/_components/dashboard/aid-stations-editor.tsx",
    "app/organizer/_components/dashboard/event-format-editors.tsx",
    "app/organizer/_components/dashboard/detail-editors.tsx",
    "app/organizer/_components/dashboard/branding-editor.tsx",
  ].map((file) => readFileSync(resolve(process.cwd(), file), "utf8")).join("\n");

  it("only targets field labels that the editors really render", () => {
    const missing = ORGANIZER_FIELD_SEARCH_ENTRIES.flatMap((entry) => entry.fieldLabels ?? [])
      .filter((label) => !sources.includes(`"${label}"`));
    expect(missing).toEqual([]);
  });

  it("only targets hand-written anchors present in the editors", () => {
    const missing = ORGANIZER_FIELD_SEARCH_ENTRIES.flatMap((entry) => entry.anchors ?? [])
      .filter((anchor) => !sources.includes(`data-organizer-field="${anchor}"`));
    expect(missing).toEqual([]);
  });

  it("uses unique keys", () => {
    const keys = ORGANIZER_FIELD_SEARCH_ENTRIES.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
