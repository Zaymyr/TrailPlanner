import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { FormatCandidate } from "../../../../lib/organizer-import-engine";
import {
  buildInitialWebsiteImportFieldSelections,
  buildInitialWebsiteImportFormatDecisions,
  getWebsiteImportValueLines,
  WebsiteImportFieldReview,
} from "./website-import-review-details";
import {
  describeWebsiteImportQuota,
  describeWebsiteImportWaiting,
  formatWebsiteImportResetTime,
} from "./website-import-status";
import type {
  RaceFormat,
  WebsiteImportClaim,
  WebsiteImportFieldResolution,
  WebsiteImportQuota,
  WebsiteImportReviewWorkflow,
} from "./types";

const makeCandidate = (overrides: Partial<FormatCandidate> = {}): FormatCandidate => ({
  candidateKey: "format-42",
  detectionKeys: ["page-42"],
  names: ["Le Grand Trail"],
  proposedName: "Le Grand Trail",
  edition: { date: "2026-09-12", year: "2026" },
  existenceConfidence: "high",
  evidence: [{
    sourceId: "official-format-page",
    kind: "official-page",
    label: "Page officielle",
    url: "https://example.test/grand-trail",
    page: null,
    edition: "2026",
    evidence: "Le Grand Trail 42 km",
  }],
  claims: [],
  completeness: {
    knownRequiredFields: ["name", "raceDate"],
    missingRequiredFields: ["distanceKm", "elevationGainM"],
  },
  suggestedExistingRaceId: null,
  ...overrides,
});

const existingRace: RaceFormat = {
  id: "race-existing",
  edition_group_id: "series-existing",
  series_name: "Le Grand Trail",
  name: "Le Grand Trail",
  distance_km: 42,
  elevation_gain_m: 2_000,
  is_live: true,
};

const makeClaim = (overrides: Partial<WebsiteImportClaim> = {}): WebsiteImportClaim => ({
  id: "claim-location",
  value: "Annecy",
  lines: null,
  verified: true,
  source: { kind: "official-page", label: "Site officiel", url: null, fileName: null, page: null, editionYear: "2026" },
  evidence: ["Départ à Annecy"],
  confidence: "high",
  ...overrides,
});

const makeResolution = (overrides: Partial<WebsiteImportFieldResolution> = {}): WebsiteImportFieldResolution => ({
  field: "location",
  label: "Lieu",
  reason: "Une source officielle complète le champ vide.",
  currentValue: null,
  currentLines: null,
  status: "safe",
  recommendedClaimId: "claim-location",
  claims: [makeClaim()],
  ...overrides,
});

const makeWorkflow = (
  eventResolutions: WebsiteImportFieldResolution[],
  formatResolutions: WebsiteImportFieldResolution[] = [],
  unchanged: string[] = []
): WebsiteImportReviewWorkflow => ({
  sessionId: "session-1",
  step: "review",
  confirmedFormats: [],
  fieldSnapshot: {},
  fieldSignature: "signature",
  eventReport: { scope: "event", name: "Événement", resolutions: eventResolutions, unchanged },
  formatReports: [{ scope: "format", raceId: "race-existing", name: "Le Grand Trail", resolutions: formatResolutions, unchanged: [] }],
});

const quota = (overrides: Partial<WebsiteImportQuota> = {}): WebsiteImportQuota => ({
  limit: 3,
  used: 1,
  remaining: 2,
  resetsAt: "2026-12-02T13:05:00.000Z",
  exempt: false,
  ...overrides,
});

describe("organizer import two-step defaults", () => {
  it("binds only an exact normalized name and never blocks an incomplete candidate", () => {
    const [decision] = buildInitialWebsiteImportFormatDecisions([makeCandidate()], [existingRace]);

    expect(decision).toMatchObject({
      candidateKeys: ["format-42"],
      mode: "bind-existing",
      targetRaceId: "race-existing",
      name: "Le Grand Trail",
    });
  });

  it("creates a separate draft when no exact name exists", () => {
    const [decision] = buildInitialWebsiteImportFormatDecisions(
      [makeCandidate({ proposedName: "Trail des Crêtes", names: ["Trail des Crêtes"] })],
      [existingRace]
    );

    expect(decision.mode).toBe("create");
    expect(decision.targetRaceId).toBeNull();
  });

  it("preselects only a high-confidence safe fill and never a conflict", () => {
    const workflow = makeWorkflow(
      [makeResolution()],
      [makeResolution({
        field: "distanceKm",
        label: "Distance",
        reason: "Deux sources officielles sont en conflit.",
        currentValue: 42,
        status: "conflict",
        recommendedClaimId: "claim-distance",
        claims: [makeClaim({
          id: "claim-distance",
          value: 43,
          source: { kind: "official-document", label: "Règlement", url: null, fileName: "reglement.pdf", page: 4, editionYear: "2026" },
          evidence: ["Parcours de 43 km"],
        })],
      })]
    );

    const selections = buildInitialWebsiteImportFieldSelections(workflow);

    expect(selections["event:event:location"]).toMatchObject({ decision: "claim", claimId: "claim-location" });
    expect(selections["format:race-existing:distanceKm"]).toMatchObject({ decision: "keep" });
  });

  it("never preselects a conflict on an empty field", () => {
    const workflow = makeWorkflow([makeResolution({ status: "conflict" })]);

    expect(buildInitialWebsiteImportFieldSelections(workflow)["event:event:location"]).toEqual({
      scope: "event",
      field: "location",
      decision: "missing",
    });
  });

  it("never preselects a value read from a scan or an image, even when safe and high-confidence", () => {
    const workflow = makeWorkflow([makeResolution({
      claims: [makeClaim({ verified: false, source: { kind: "ocr", label: "affiche.jpg", url: null, fileName: "affiche.jpg", page: null, editionYear: null } })],
    })]);

    expect(buildInitialWebsiteImportFieldSelections(workflow)["event:event:location"]).toMatchObject({ decision: "missing" });
  });
});

describe("organizer import review rendering", () => {
  const blockLines = ["Parking du stade · 200 places", "Parking de la mairie"];
  const blockValue = { block: "parkings", data: { items: [] }, lines: blockLines };

  it("renders whole values from their readable lines, scalars from their value", () => {
    expect(getWebsiteImportValueLines(blockValue as never, blockLines)).toEqual(blockLines);
    expect(getWebsiteImportValueLines("Annecy", null)).toBeNull();
    expect(getWebsiteImportValueLines(null, null)).toBeNull();

    const markup = renderToStaticMarkup(createElement(WebsiteImportFieldReview, {
      workflow: makeWorkflow([makeResolution({
        field: "parkings",
        label: "Parkings",
        recommendedClaimId: "claim-parkings",
        claims: [makeClaim({ id: "claim-parkings", value: blockValue as never, lines: blockLines })],
      })]),
      selections: {},
      onSelectionChange: () => undefined,
    }));

    expect(markup).toContain("<li class=\"break-words\">Parking du stade · 200 places</li>");
    expect(markup).toContain("<li class=\"break-words\">Parking de la mairie</li>");
    expect(markup).not.toContain("&quot;block&quot;");
  });

  it("flags an unverified value, warns before replacing the aid-station list, and lists confirmed fields", () => {
    const currentStations = [{ name: "Col", distanceKm: 12, waterRefill: true, solidRefill: null, assistanceAllowed: null }];
    const readStations = [{ name: "Col du Pré", distanceKm: 12.5, waterRefill: true, solidRefill: true, assistanceAllowed: null }];
    const markup = renderToStaticMarkup(createElement(WebsiteImportFieldReview, {
      workflow: makeWorkflow(
        [makeResolution({ claims: [makeClaim({ verified: false })] })],
        [makeResolution({
          field: "aidStations",
          label: "Ravitaillements",
          currentValue: currentStations,
          currentLines: ["km 12 — Col · eau"],
          status: "review",
          recommendedClaimId: null,
          claims: [makeClaim({ id: "claim-stations", value: readStations, lines: ["km 12,5 — Col du Pré · eau, solide"] })],
        })],
        ["Nom", "Site officiel"]
      ),
      selections: {},
      onSelectionChange: () => undefined,
    }));

    expect(markup).toContain("À vérifier");
    expect(markup).toContain("n’a pas pu être vérifiée automatiquement");
    expect(markup).toContain("remplace toute la liste actuelle des ravitos");
    expect(markup).toContain("km 12 — Col · eau");
    expect(markup).toContain("km 12,5 — Col du Pré · eau, solide");
    expect(markup).toContain("2 informations déjà à jour : Nom, Site officiel");
  });
});

describe("organizer import allowance and waiting status", () => {
  const now = new Date("2026-12-02T10:00:00.000Z");

  it("states the analyses left", () => {
    expect(describeWebsiteImportQuota(quota(), now, "UTC")).toEqual({
      canLaunch: true,
      text: "Il te reste 2 analyses sur 3 pour les dernières 24 heures. Une analyse qui échoue n’est pas décomptée.",
    });
    expect(describeWebsiteImportQuota(quota({ used: 2, remaining: 1 }), now, "UTC").text).toContain("Il te reste 1 analyse sur 3");
  });

  it("blocks the launch when used up and says when the next one frees up, in local time", () => {
    expect(describeWebsiteImportQuota(quota({ used: 3, remaining: 0 }), now, "UTC")).toEqual({
      canLaunch: false,
      text: "Tu as utilisé tes 3 analyses des dernières 24 heures. La prochaine sera disponible à 13:05.",
    });
    expect(formatWebsiteImportResetTime("2026-12-03T08:30:00.000Z", now, "UTC")).toBe("demain à 08:30");
    expect(formatWebsiteImportResetTime("2026-12-02T23:30:00.000Z", now, "Europe/Paris")).toBe("demain à 00:30");
    expect(describeWebsiteImportQuota(quota({ used: 3, remaining: 0, resetsAt: null }), now, "UTC").text).toContain("d’ici 24 heures");
  });

  it("shows no limit to an exempt admin and nothing when the allowance is unknown", () => {
    expect(describeWebsiteImportQuota(quota({ used: 5, remaining: 0, exempt: true }), now)).toEqual({ canLaunch: true, text: null });
    expect(describeWebsiteImportQuota(null, now)).toEqual({ canLaunch: true, text: null });
  });

  it("moves from reading the site to the assisted reading as time passes", () => {
    const sources = { hasPages: true, hasDocuments: true };
    expect(describeWebsiteImportWaiting(3, sources).title).toBe("Lecture des pages du site…");
    expect(describeWebsiteImportWaiting(30, sources)).toEqual({
      title: "Lecture assistée des pages et des documents…",
      detail: "Cela prend environ une minute. Garde cette fenêtre ouverte.",
      elapsed: "Temps écoulé : 30 s",
    });
    expect(describeWebsiteImportWaiting(95, { hasPages: false, hasDocuments: true })).toMatchObject({
      title: "Lecture assistée des documents…",
      elapsed: "Temps écoulé : 1 min 35 s",
    });
  });
});
