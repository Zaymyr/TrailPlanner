import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  groundExtraction,
  ORGANIZER_IMPORT_EXTRACTION_LIMITS,
  parseRawExtraction,
  prepareExtractionSources,
  type ExtractionSource,
  type RawExtraction,
} from "./organizer-import-extraction";

const page = (text: string, overrides: Partial<ExtractionSource> = {}): ExtractionSource => ({
  sourceId: "https://trail.example/",
  kind: "page",
  label: "Trail des Crêtes",
  url: "https://trail.example/",
  text,
  pages: [],
  native: null,
  ...overrides,
});

const scan = (overrides: Partial<ExtractionSource> = {}): ExtractionSource => ({
  sourceId: "document:0",
  kind: "document",
  label: "roadbook.pdf",
  url: null,
  text: null,
  pages: [],
  native: { mediaType: "application/pdf", data: Buffer.from("%PDF"), pageCount: 6 },
  ...overrides,
});

const emptyEvent = (): RawExtraction["event"] => ({
  name: [], location: [], instagramUrl: [], facebookUrl: [], startAddress: [], finishAddress: [],
  emergencyContact: [], mandatoryEquipment: [], bibPickup: [], parkings: [], shuttleLines: [], programme: [], runnerInfo: [],
});

const format = (overrides: Partial<RawExtraction["formats"][number]> = {}): RawExtraction["formats"][number] => ({
  name: "Le 42",
  aliases: [],
  ref: { source: 0, page: null, quote: "Le 42 km" },
  matchesExisting: null,
  raceDate: [], locationText: [], distanceKm: [], elevationGainM: [], elevationLossM: [], startTime: [], finishCutoffTime: [],
  aidStations: [], mandatoryEquipment: [], bibPickup: [], runnerInfo: [],
  ...overrides,
});

const raw = (overrides: Partial<RawExtraction> = {}): RawExtraction => ({ sources: [], event: emptyEvent(), formats: [], ...overrides });

describe("groundExtraction", () => {
  const text = "Trail des Crêtes — samedi 12 juin 2027.\nLe 42 km : 2 400 m D+, départ à 6h30 de l’église d’Arêches.\nPC course : 06 12 34 56 78";

  it("keeps a value whose quote is in the page, whatever the apostrophes, accents and spacing", () => {
    const result = groundExtraction(raw({
      formats: [format({
        distanceKm: [{ value: 42, ref: { source: 0, page: null, quote: "Le 42 km : 2 400 m D+" } }],
        elevationGainM: [{ value: 2400, ref: { source: 0, page: null, quote: "Le 42 km : 2 400 m D+" } }],
        startTime: [{ value: "06:30", ref: { source: 0, page: null, quote: "départ à 6h30 de l'eglise d'Arêches" } }],
      })],
    }), [page(text)], { existingFormats: [] });

    expect(result.droppedFacts).toBe(0);
    expect(result.facts.map((fact) => [fact.field, fact.value, fact.ref.verified])).toEqual([
      ["startTime", "06:30", true],
      ["distanceKm", 42, true],
      ["elevationGainM", 2400, true],
    ]);
  });

  it("drops a value whose quote is not in the page", () => {
    const result = groundExtraction(raw({
      formats: [format({ distanceKm: [{ value: 45, ref: { source: 0, page: null, quote: "Le parcours fait 45 km" } }] })],
    }), [page(text)], { existingFormats: [] });

    expect(result.facts).toEqual([]);
    expect(result.droppedFacts).toBe(1);
  });

  it("drops a figure that is not readable in its own quote", () => {
    const result = groundExtraction(raw({
      formats: [format({ elevationGainM: [{ value: 2500, ref: { source: 0, page: null, quote: "Le 42 km : 2 400 m D+" } }] })],
    }), [page(text)], { existingFormats: [] });

    expect(result.facts).toEqual([]);
    expect(result.droppedFacts).toBe(1);
  });

  it("drops a format the page does not name", () => {
    const result = groundExtraction(raw({
      formats: [format({ name: "L'Ultra", ref: { source: 0, page: null, quote: "L'Ultra 110 km" } })],
    }), [page(text)], { existingFormats: [] });

    expect(result.formats).toEqual([]);
  });

  it("keeps a value read from a scan, flagged unverified with its page", () => {
    const result = groundExtraction(raw({
      formats: [format({
        ref: { source: 0, page: 2, quote: "Le 42 km" },
        distanceKm: [{ value: 42, ref: { source: 0, page: 3, quote: "Distance 42 km" } }],
      })],
    }), [scan()], { existingFormats: [] });

    expect(result.formats[0].ref).toMatchObject({ verified: false, page: 2 });
    expect(result.facts).toEqual([expect.objectContaining({ field: "distanceKm", value: 42, ref: expect.objectContaining({ verified: false, page: 3 }) })]);
  });

  it("finds the PDF page a verified quote sits on", () => {
    const document = page("[page 1]\nSommaire\n\n[page 4]\nPC course : 06 12 34 56 78", {
      kind: "document",
      url: null,
      pages: [{ page: 1, text: "Sommaire" }, { page: 4, text: "PC course : 06 12 34 56 78" }],
    });
    const result = groundExtraction(raw({
      event: { ...emptyEvent(), emergencyContact: [{ refs: [{ source: 0, page: null, quote: "PC course : 06 12 34 56 78" }], name: "PC course", phone: "06 12 34 56 78" }] },
    }), [document], { existingFormats: [] });

    expect(result.facts[0]).toMatchObject({ field: "emergencyContact", ref: { verified: true, page: 4 } });
    expect(result.facts[0].value).toMatchObject({ block: "emergencyContact", lines: ["PC course · 06 12 34 56 78"] });
  });

  it("normalizes dates and times and refuses what is not one", () => {
    const result = groundExtraction(raw({
      formats: [format({
        raceDate: [
          { value: "2027-06-12", ref: { source: 0, page: null, quote: "samedi 12 juin 2027" } },
          { value: "12 juin", ref: { source: 0, page: null, quote: "samedi 12 juin 2027" } },
        ],
        finishCutoffTime: [{ value: "12 h de course", ref: { source: 0, page: null, quote: "départ à 6h30" } }],
      })],
    }), [page(text)], { existingFormats: [] });

    expect(result.facts.map((fact) => [fact.field, fact.value])).toEqual([["raceDate", "2027-06-12"]]);
    expect(result.droppedFacts).toBe(2);
  });

  it("only keeps http(s) links", () => {
    const linked = page(`${text}\nInstagram : instagram.com/trail_cretes — javascript:alert(1)`);
    const result = groundExtraction(raw({
      event: {
        ...emptyEvent(),
        instagramUrl: [{ value: "instagram.com/trail_cretes", ref: { source: 0, page: null, quote: "Instagram : instagram.com/trail_cretes" } }],
        facebookUrl: [{ value: "javascript:alert(1)", ref: { source: 0, page: null, quote: "javascript:alert(1)" } }],
      },
    }), [linked], { existingFormats: [] });

    expect(result.facts.map((fact) => [fact.field, fact.value])).toEqual([["instagramUrl", "https://instagram.com/trail_cretes"]]);
  });

  it("only suggests an existing format that is really in the list", () => {
    const result = groundExtraction(raw({
      formats: [
        format({ matchesExisting: "Marathon des Crêtes" }),
        format({ name: "Le 42 bis", matchesExisting: "Format inventé" }),
      ],
    }), [page(text)], { existingFormats: ["Marathon des crêtes"] });

    expect(result.formats.map((entry) => entry.matchesExisting)).toEqual(["Marathon des crêtes", null]);
  });

  it("orders aid stations along the course and drops those without a usable distance", () => {
    const station = { stationType: null, waterRefill: true, solidRefill: null, assistanceAllowed: null, cutoffTime: "14h", cutoffDayOffset: 0, dropBagAvailable: null, toilets: true, shelter: null, medical: null, hotDrinks: null, hotFood: null, maxStopMinutes: null, supportersAccess: null, note: null };
    const result = groundExtraction(raw({
      formats: [format({
        aidStations: [{
          refs: [{ source: 0, page: null, quote: "Le 42 km" }],
          stations: [
            { ...station, name: "Col du Pré", distanceKm: 28 },
            { ...station, name: "Arêches", distanceKm: 12.346 },
            { ...station, name: "Sans kilomètre", distanceKm: -1 },
          ],
        }],
      })],
    }), [page(text)], { existingFormats: [] });

    const stations = result.facts[0].value as Array<{ name: string; distanceKm: number; details: { cutoffTime: string | null; amenities: { toilets: boolean | null } } }>;
    expect(stations.map((entry) => [entry.name, entry.distanceKm])).toEqual([["Arêches", 12.35], ["Col du Pré", 28]]);
    expect(stations[0].details).toMatchObject({ cutoffTime: "14:00", amenities: { toilets: true } });
  });
});

describe("parseRawExtraction", () => {
  it("drops a malformed block without losing the rest of the reading", () => {
    const parsed = parseRawExtraction({
      sources: [{ source: 0, role: "regulation", editionYear: 2027 }],
      event: { name: [{ value: "Trail des Crêtes", ref: { source: 0, page: null, quote: "Trail des Crêtes" } }], parkings: [{ refs: "none", items: [] }] },
      formats: [
        { name: "Le 42", aliases: ["42K", 7], ref: { source: 0, page: null, quote: "Le 42 km" }, distanceKm: [{ value: "quarante-deux", ref: { source: 0, page: null, quote: "x" } }] },
        { aliases: [] },
      ],
    });

    expect(parsed?.invalidPieces).toBe(3);
    expect(parsed?.raw.event.name).toHaveLength(1);
    expect(parsed?.raw.event.parkings).toEqual([]);
    expect(parsed?.raw.formats).toHaveLength(1);
    expect(parsed?.raw.formats[0]).toMatchObject({ name: "Le 42", aliases: ["42K"], distanceKm: [], aidStations: [] });
  });

  it("refuses an answer that is not an object", () => {
    expect(parseRawExtraction(null)).toBeNull();
    expect(parseRawExtraction([])).toBeNull();
  });
});

describe("prepareExtractionSources", () => {
  it("cuts an oversized text and says so instead of truncating silently", () => {
    const total = ORGANIZER_IMPORT_EXTRACTION_LIMITS.maxTotalTextCharacters;
    const { sources, warnings } = prepareExtractionSources([
      page("court ".repeat(100)),
      page("a".repeat(total), { label: "Règlement" }),
      page("b".repeat(total), { label: "Roadbook" }),
    ]);

    // The short page is kept whole; the two long documents share the rest equally.
    expect(sources.map((source) => source.text?.length)).toEqual([600, (total - 600) / 2, (total - 600) / 2]);
    expect(warnings).toEqual([
      expect.stringContaining("Règlement : texte trop long"),
      expect.stringContaining("Roadbook : texte trop long"),
    ]);
  });

  it("keeps a single long document whole when it fits the total budget", () => {
    const { sources, warnings } = prepareExtractionSources([page("a".repeat(180_000))]);

    expect(sources[0].text).toHaveLength(180_000);
    expect(warnings).toEqual([]);
  });

  it("refuses scanned documents beyond the page budget and oversized images, with a reason", () => {
    const { sources, warnings } = prepareExtractionSources([
      scan({ label: "court.pdf", native: { mediaType: "application/pdf", data: Buffer.alloc(10), pageCount: 30 } }),
      scan({ label: "long.pdf", native: { mediaType: "application/pdf", data: Buffer.alloc(10), pageCount: 30 } }),
      scan({ label: "photo.jpg", native: { mediaType: "image/jpeg", data: Buffer.alloc(ORGANIZER_IMPORT_EXTRACTION_LIMITS.maxImageBytes + 1), pageCount: 1 } }),
    ]);

    expect(sources.map((source) => source.label)).toEqual(["court.pdf"]);
    expect(warnings).toEqual([
      expect.stringContaining("long.pdf : document scanné trop long"),
      expect.stringContaining("photo.jpg : image trop lourde"),
    ]);
  });

  it("skips sources with nothing to read", () => {
    expect(prepareExtractionSources([page("   "), page("Trail des Crêtes, samedi 12 juin 2027")]).sources).toHaveLength(1);
  });
});
