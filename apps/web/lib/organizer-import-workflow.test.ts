import { describe, expect, it } from "vitest";

import { parseOrganizerEventDetails, parseOrganizerRaceDetails } from "./organizer-dashboard-details";
import { buildOrganizerImportBlockValue, canonicalizeImportBlock, normalizeImportUrl } from "./organizer-import-blocks";
import { groupClaimsIntoFieldResolutions, buildSourceClaims, organizerClaimValuesAreConcordant } from "./organizer-import-engine";
import type { ExtractionSource, GroundedExtraction } from "./organizer-import-extraction";
import {
  ALL_FORMATS_SCOPE_KEY,
  applyEventSelections,
  applyRaceSelections,
  buildExtractionCandidates,
  buildExtractionEventClaims,
  buildExtractionSources,
  buildScraperCandidates,
  currentEventValues,
  currentRaceValues,
  describeClaimValue,
  mergeFormatCandidates,
} from "./organizer-import-workflow";
import type { OrganizerWebsiteImportPreview, OrganizerWebsiteImportRace } from "./organizer-website-import";

const sources: ExtractionSource[] = [
  { sourceId: "https://trail.example/", kind: "page", label: "Trail des Crêtes", url: "https://trail.example/", text: "…", pages: [], native: null },
  { sourceId: "document:0", kind: "document", label: "roadbook.pdf", url: null, text: null, pages: [], native: { mediaType: "application/pdf", data: Buffer.from(""), pageCount: 4 } },
];

const verified = { sourceIndex: 0, page: null, quote: "Le 42 km : 2 400 m D+", verified: true };
const scanned = { sourceIndex: 1, page: 3, quote: "Ravito km 12", verified: false };

const parkings = buildOrganizerImportBlockValue("parkings", { items: [{ name: "Parking du stade", address: "Rue du stade", capacity: 200, paid: false, note: null }] })!;
const runnerInfo = buildOrganizerImportBlockValue("runnerInfo", {
  startArea: { address: "Place de l'église", opensAt: "05:30", note: null },
  briefing: { date: null, time: null, location: null, videoUrl: null, mandatory: null, note: null },
  rules: { regulationUrl: null, polesAllowed: "allowed", cupRequired: true, musicAllowed: null, outsideAssistanceForbidden: null, note: null },
})!;

const reading = (): GroundedExtraction => ({
  sources: [{ sourceIndex: 0, role: "event_overview", editionYear: 2027 }],
  formats: [
    { index: 0, name: "Marathon des Crêtes", aliases: ["Le 42", "MDC"], matchesExisting: null, ref: verified },
    { index: 1, name: "La Découverte", aliases: [], matchesExisting: "Trail découverte 12 km", ref: scanned },
  ],
  facts: [
    { scope: "format", formatIndex: 0, field: "distanceKm", value: 42, ref: verified },
    { scope: "format", formatIndex: 1, field: "distanceKm", value: 12, ref: scanned },
    { scope: "event", formatIndex: null, field: "parkings", value: parkings, ref: verified },
    { scope: "event", formatIndex: null, field: "runnerInfo", value: runnerInfo, ref: verified },
  ],
  droppedFacts: 0,
});

const scraperRace = (overrides: Partial<OrganizerWebsiteImportRace>): OrganizerWebsiteImportRace => ({
  key: "race:a", name: "Le 42", seriesName: "Le 42", raceDate: "2027-06-12", locationText: null, distanceKm: 42.3,
  elevationGainM: 2410, elevationLossM: 2410, externalSiteUrl: null, thumbnailUrl: null, aidStations: [],
  gpxContent: null, gpxStorageLabel: null, missingFields: [], hasReliableGpx: false,
  ...overrides,
});

const preview = (races: OrganizerWebsiteImportRace[]): OrganizerWebsiteImportPreview => ({
  source: { provider: "generic", url: "https://trail.example/", label: "Site" },
  event: { name: "Trail des Crêtes", location: null, raceDate: "2027-06-12", officialWebsiteUrl: "https://trail.example/", thumbnailUrl: null, logistics: { mandatoryEquipment: [], shuttles: null, startAddress: null, officialParkings: null } },
  races,
  missingFields: [],
  warnings: [],
  canApply: true,
});

describe("format candidates", () => {
  const existing = [
    { id: "race-42", name: "MDC", seriesName: "MDC", raceDate: "2027-06-12", distanceKm: 42 },
    { id: "race-12", name: "Trail découverte 12 km", seriesName: "Découverte", raceDate: "2027-06-12", distanceKm: 12 },
  ];

  it("builds one candidate per format read, bound to an existing format by name or by the model's match", () => {
    const candidates = buildExtractionCandidates(reading(), sources, existing);

    expect(candidates.map((candidate) => [candidate.proposedName, candidate.suggestedExistingRaceId, candidate.existenceConfidence])).toEqual([
      ["Marathon des Crêtes", "race-42", "high"],
      ["La Découverte", "race-12", "low"],
    ]);
    expect(candidates[0].claims.map((claim) => [claim.field, claim.value, claim.confidence, claim.source.kind])).toEqual([
      ["name", "Marathon des Crêtes", "high", "official-page"],
      ["distanceKm", 42, "high", "official-page"],
    ]);
  });

  it("marks what was read from a scan as low confidence, with its page", () => {
    const [, scannedCandidate] = buildExtractionCandidates(reading(), sources, existing);

    expect(scannedCandidate.claims[1]).toMatchObject({ field: "distanceKm", confidence: "low", source: { kind: "ocr", page: 3, label: "roadbook.pdf" } });
  });

  it("keeps only the scraper formats proven by a track or structured data once the model has read the site", () => {
    const fromHeadings = scraperRace({ key: "race:heading", name: "Rotary Club" });
    const fromGpx = scraperRace({ key: "race:gpx", gpxContent: "<gpx/>", hasReliableGpx: true });

    expect(buildScraperCandidates(preview([fromHeadings, fromGpx]), [], { structuredOnly: true }).map((candidate) => candidate.candidateKey)).toEqual(["race:gpx"]);
    expect(buildScraperCandidates(preview([fromHeadings, fromGpx]), [], { structuredOnly: false })).toHaveLength(2);
  });

  it("folds a scraper format into the model's when an alias names it, and never by distance alone", () => {
    const ai = buildExtractionCandidates(reading(), sources, []);
    const named = buildScraperCandidates(preview([scraperRace({ key: "race:gpx", name: "Le 42", gpxContent: "<gpx/>", hasReliableGpx: true })]), [], { structuredOnly: true });
    const anonymous = buildScraperCandidates(preview([scraperRace({ key: "race:anon", name: "Parcours 12 km", seriesName: "Parcours 12 km", distanceKm: 12, gpxContent: "<gpx/>", hasReliableGpx: true })]), [], { structuredOnly: true });

    const merged = mergeFormatCandidates(ai, [...named, ...anonymous]);

    expect(merged.map((candidate) => candidate.proposedName)).toEqual(["Marathon des Crêtes", "La Découverte", "Parcours 12 km"]);
    expect(merged[0].detectionKeys).toContain("race:gpx");
    expect(merged[0].claims.filter((claim) => claim.field === "distanceKm").map((claim) => claim.value)).toEqual([42, 42.3]);
    expect(merged[0].claims.every((claim) => claim.scope.scopeKey === merged[0].candidateKey)).toBe(true);
  });
});

describe("event claims", () => {
  it("keeps event blocks at event level and holds runner information for every format", () => {
    const { eventClaims, sharedFormatClaims } = buildExtractionEventClaims(reading(), sources);

    expect(eventClaims.map((claim) => [claim.scope.kind, claim.field])).toEqual([["event", "parkings"]]);
    expect(sharedFormatClaims.map((claim) => [claim.scope.scopeKey, claim.field])).toEqual([[ALL_FORMATS_SCOPE_KEY, "runnerInfo"]]);
  });
});

describe("sources handed to the model", () => {
  it("puts what the organizer supplied before what was found by following links, and sends scans as files", () => {
    const built = buildExtractionSources(
      [
        { url: "https://trail.example/", title: "Accueil", text: "Accueil", isPrimary: true, discovery: "primary" },
        { url: "https://trail.example/tarifs", title: null, text: "Tarifs", isPrimary: false, discovery: "discovered" },
        { url: "https://trail.example/reglement.pdf", title: "Règlement", text: "Article 1", isPrimary: false, discovery: "additional" },
      ],
      [
        { sourceId: "document:0", fileName: "roadbook.pdf", mediaType: "application/pdf", sizeBytes: 10, pageCount: 2, text: "Page une\nPage deux", pages: [{ page: 1, text: "Page une" }, { page: 2, text: "Page deux" }], status: "text", message: null, data: Buffer.from("") },
        { sourceId: "document:1", fileName: "affiche.jpg", mediaType: "image/jpeg", sizeBytes: 10, pageCount: 1, text: null, pages: [], status: "scanned", message: null, data: Buffer.from("x") },
        { sourceId: "document:2", fileName: "casse.pdf", mediaType: "application/pdf", sizeBytes: 10, pageCount: null, text: null, pages: [], status: "rejected", message: "Impossible de lire ce PDF.", data: Buffer.from("") },
      ]
    );

    expect(built.map((source) => [source.label, source.kind])).toEqual([
      ["Accueil", "page"],
      ["Règlement", "document"],
      ["roadbook.pdf", "document"],
      ["affiche.jpg", "document"],
      ["https://trail.example/tarifs", "page"],
    ]);
    expect(built[2].text).toBe("[page 1]\nPage une\n\n[page 2]\nPage deux");
    expect(built[3]).toMatchObject({ text: null, native: { mediaType: "image/jpeg" } });
  });
});

describe("review of whole values", () => {
  it("treats an identical block as unchanged and a different one as a difference the model never arbitrates", () => {
    const same = buildOrganizerImportBlockValue("parkings", { items: [{ name: "parking du STADE", address: "Rue du Stade", capacity: 200, paid: false, note: null }] })!;
    const other = buildOrganizerImportBlockValue("parkings", { items: [{ name: "Parking de la gare", address: null, capacity: null, paid: true, note: null }] })!;

    expect(canonicalizeImportBlock(same)).toBe(canonicalizeImportBlock(parkings));
    expect(organizerClaimValuesAreConcordant("parkings", parkings, same)).toBe(true);
    expect(organizerClaimValuesAreConcordant("parkings", parkings, other)).toBe(false);

    const { eventClaims } = buildExtractionEventClaims(reading(), sources);
    const [resolution] = groupClaimsIntoFieldResolutions(buildSourceClaims({ currentData: { event: { parkings: other } }, additionalClaims: eventClaims }))
      .filter((entry) => entry.field === "parkings");

    expect(resolution).toMatchObject({ status: "conflict", requiresLlm: false, canPreselect: false, recommendedClaimId: null });
  });

  it("preselects a verified block that fills an empty field, and never an unverified one", () => {
    const { eventClaims } = buildExtractionEventClaims(reading(), sources);
    const filled = groupClaimsIntoFieldResolutions(buildSourceClaims({ additionalClaims: eventClaims })).find((entry) => entry.field === "parkings");
    const candidates = buildExtractionCandidates(reading(), sources, []);
    const unverified = groupClaimsIntoFieldResolutions(candidates[1].claims).find((entry) => entry.field === "distanceKm");

    expect(filled).toMatchObject({ status: "resolved", canPreselect: true });
    expect(unverified).toMatchObject({ status: "resolved", canPreselect: false });
  });

  it("describes blocks and aid stations in plain lines, and leaves scalars alone", () => {
    expect(describeClaimValue(parkings)).toEqual(["Parking du stade · Rue du stade · 200 places · gratuit"]);
    expect(describeClaimValue([{
      name: "Col du Pré", distanceKm: 28.5, waterRefill: true, solidRefill: true, assistanceAllowed: null,
      details: { stationType: "solid", cutoffTime: "14:00", cutoffDayOffset: 1, dropBagAvailable: null, amenities: { toilets: true, shelter: null, medical: null, hotDrinks: null, hotFood: null }, maxStopMinutes: null, supportersAccess: "forbidden", note: null },
    }])).toEqual(["km 28,5 — Col du Pré · eau, solide · barrière 14:00 (J+1) · toilettes · accompagnants interdits"]);
    expect(describeClaimValue(42)).toBeNull();
    expect(describeClaimValue(["Sifflet"])).toBeNull();
  });
});

describe("applying accepted values", () => {
  it("writes event blocks into the form without touching what the import does not carry", () => {
    const details = parseOrganizerEventDetails({
      access: { startLocation: { label: "Mairie", lat: 45.6, lng: 6.5, googleMapsUrl: null, source: "autocomplete" }, roadRestrictions: "Route du col fermée" },
      emergencyContact: { name: "PC course", phone: null },
    });

    const result = applyEventSelections(details, [
      { field: "name", value: "Trail des Crêtes" },
      { field: "parkings", value: parkings },
      { field: "startAddress", value: "Place de l'église" },
      { field: "instagramUrl", value: "instagram.com/trail_cretes" },
      { field: "emergencyContact", value: buildOrganizerImportBlockValue("emergencyContact", { name: null, phone: "06 12 34 56 78" })! },
    ]);

    expect(result.patch).toEqual({ name: "Trail des Crêtes" });
    expect(result.details?.access.parkings).toEqual([expect.objectContaining({ name: "Parking du stade", capacity: 200, location: expect.objectContaining({ label: "Rue du stade", source: "manual" }) })]);
    expect(result.details?.access).toMatchObject({ startAddress: "Place de l'église", roadRestrictions: "Route du col fermée", startLocation: { label: "Mairie", lat: 45.6, source: "autocomplete" } });
    expect(result.details?.instagramUrl).toBe("https://instagram.com/trail_cretes");
    expect(result.details?.emergencyContact).toEqual({ name: "PC course", phone: "06 12 34 56 78" });
  });

  it("returns no details when nothing in them changed", () => {
    expect(applyEventSelections(parseOrganizerEventDetails(null), [{ field: "location", value: "Arêches" }])).toEqual({ patch: { location: "Arêches" }, details: null });
  });

  it("turns a format-specific block into an override and maps aid-station details", () => {
    const equipment = buildOrganizerImportBlockValue("mandatoryEquipment", { items: [{ label: "Veste imperméable", required: true, cold: true, heat: false, note: null }] })!;

    const result = applyRaceSelections(parseOrganizerRaceDetails(null), [
      { field: "distanceKm", value: 42 },
      { field: "startTime", value: "06:30" },
      { field: "externalSiteUrl", value: "javascript:alert(1)" },
      { field: "mandatoryEquipment", value: equipment },
      { field: "runnerInfo", value: runnerInfo },
      { field: "aidStations", value: [{
        name: "Col du Pré", distanceKm: 28, waterRefill: true, solidRefill: null, assistanceAllowed: false,
        details: { stationType: "life_base", cutoffTime: "14:00", cutoffDayOffset: 0, dropBagAvailable: true, amenities: { toilets: true, shelter: null, medical: null, hotDrinks: null, hotFood: null }, maxStopMinutes: null, supportersAccess: null, note: null },
      }] },
    ]);

    expect(result.fields).toEqual({
      distanceKm: 42,
      aidStations: [{
        name: "Col du Pré", distanceKm: 28, waterRefill: true, assistanceAllowed: false, orderIndex: 0,
        organizerDetails: expect.objectContaining({ stationType: "life_base", cutoffTime: "14:00", cutoffDayOffset: 0, dropBagAvailable: true, amenities: { toilets: true, shelter: false, medical: false, hotDrinks: false, hotFood: false } }),
      }],
    });
    expect(result.details?.schedule.startTime).toBe("06:30");
    expect(result.details?.mandatoryEquipment).toMatchObject({ overrideEnabled: true, items: [expect.objectContaining({ label: "Veste imperméable", cold: true })] });
    expect(result.details?.runnerInfo.startAreaDetails).toMatchObject({ opensAt: "05:30", location: { label: "Place de l'église" } });
    expect(result.details?.runnerInfo.rulesDetails.keyRules).toMatchObject({ polesAllowed: "allowed", cupRequired: true, musicAllowed: null });
  });
});

describe("current values shown beside the proposals", () => {
  it("expresses the saved form as blocks and treats a draft's zero figures as unknown", () => {
    const eventValues = currentEventValues({ name: "Trail des Crêtes", location: "Arêches" }, parseOrganizerEventDetails({
      access: { parkings: [{ id: "p1", name: "Parking du stade", location: { label: "Rue du stade" }, capacity: 200, paid: false, note: null }] },
    }));
    const raceValues = currentRaceValues({
      name: "Le 42", series_name: "Le 42", race_date: "2027-06-12", distance_km: 0, elevation_gain_m: 0, elevation_loss_m: 0,
      missing_required_fields: ["distance_km"], data_status: "draft",
      race_aid_stations: [{ name: "Col du Pré", km: 28, water_available: true, solid_available: false, assistance_allowed: null }],
    }, parseOrganizerRaceDetails(null));

    expect(eventValues.parkings && canonicalizeImportBlock(eventValues.parkings as never)).toBe(canonicalizeImportBlock(parkings));
    expect(eventValues.shuttleLines).toBeUndefined();
    expect(raceValues).toMatchObject({ name: "Le 42", raceDate: "2027-06-12" });
    expect(raceValues.distanceKm).toBeUndefined();
    expect(raceValues.elevationGainM).toBeUndefined();
    expect(raceValues.elevationLossM).toBeUndefined();
    expect(raceValues.runnerInfo).toBeUndefined();
    expect(raceValues.aidStations).toEqual([{ name: "Col du Pré", distanceKm: 28, waterRefill: true, solidRefill: false, assistanceAllowed: null }]);
  });
});

describe("links kept from a source", () => {
  it("accepts only http(s) addresses", () => {
    expect(normalizeImportUrl("https://trail.example/reglement.pdf")).toBe("https://trail.example/reglement.pdf");
    expect(normalizeImportUrl("www.trail.example")).toBe("https://www.trail.example/");
    expect(normalizeImportUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeImportUrl("data:text/html,x")).toBeNull();
    expect(normalizeImportUrl("mailto:orga@trail.example")).toBeNull();
    expect(normalizeImportUrl("  ")).toBeNull();
  });
});
