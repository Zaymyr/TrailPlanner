import type { z } from "zod";

import type {
  organizerEventDetailsSchema,
  organizerRaceDetailsSchema,
} from "./organizer-dashboard-details";
import type { OrganizerDocumentSource } from "./organizer-document-import";
import {
  applyImportAidStationDetails,
  applyImportBibPickup,
  applyImportEquipment,
  applyImportParkings,
  applyImportProgramme,
  applyImportRunnerInfo,
  applyImportShuttleLines,
  currentBibPickupBlock,
  currentEquipmentBlock,
  currentEventBlocks,
  currentRunnerInfoBlock,
  describeImportAidStationDetails,
  isOrganizerImportBlockValue,
  normalizeImportUrl,
  parseOrganizerImportBlockData,
} from "./organizer-import-blocks";
import {
  buildFormatCandidates,
  createSourceClaim,
  formatCandidateSchema,
  type FormatCandidate,
  type OrganizerImportAidStationClaim,
  type OrganizerImportClaimField,
  type OrganizerImportClaimValue,
  type OrganizerImportExistingRace,
  type OrganizerImportFieldValues,
  type SourceClaim,
} from "./organizer-import-engine";
import type { ExtractedFact, ExtractedRef, ExtractionSource, GroundedExtraction, OrganizerImportSourceRole } from "./organizer-import-extraction";
import type { OrganizerOfficialSourceDocument, OrganizerWebsiteImportPreview } from "./organizer-website-import";

/**
 * Glue between the three stages of an assisted import: what was fetched and read (sources), what
 * the model reported (grounded facts) and what the organizer reviews and applies (claims, then
 * patches of `organizer_details`). Pure functions only: the route owns I/O, sessions and quota.
 */

type OrganizerEventDetails = z.infer<typeof organizerEventDetailsSchema>;
type OrganizerRaceDetails = z.infer<typeof organizerRaceDetailsSchema>;

export const ALL_FORMATS_SCOPE_KEY = "all-formats";

export const ORGANIZER_IMPORT_EVENT_FIELDS: OrganizerImportClaimField[] = [
  "name",
  "location",
  "officialWebsiteUrl",
  "instagramUrl",
  "facebookUrl",
  "emergencyContact",
  "startAddress",
  "finishAddress",
  "bibPickup",
  "mandatoryEquipment",
  "parkings",
  "shuttleLines",
  "programme",
];

export const ORGANIZER_IMPORT_FORMAT_FIELDS: OrganizerImportClaimField[] = [
  "name",
  "raceDate",
  "locationText",
  "distanceKm",
  "elevationGainM",
  "elevationLossM",
  "startTime",
  "finishCutoffTime",
  "gpx",
  "aidStations",
  "runnerInfo",
  "mandatoryEquipment",
  "bibPickup",
  "externalSiteUrl",
  "thumbnailUrl",
];

export const ORGANIZER_IMPORT_FIELD_LABELS: Record<string, string> = {
  name: "Nom",
  seriesName: "Nom de série",
  raceDate: "Date",
  location: "Lieu de l'événement",
  locationText: "Lieu du format",
  distanceKm: "Distance",
  elevationGainM: "Dénivelé positif",
  elevationLossM: "Dénivelé négatif",
  officialWebsiteUrl: "Site officiel",
  instagramUrl: "Instagram",
  facebookUrl: "Facebook",
  externalSiteUrl: "Page du format",
  thumbnailUrl: "Image",
  gpx: "Trace GPX",
  aidStations: "Ravitaillements",
  startTime: "Heure de départ",
  finishCutoffTime: "Heure limite d'arrivée",
  bibPickup: "Retrait des dossards",
  mandatoryEquipment: "Matériel",
  emergencyContact: "Contact secours",
  startAddress: "Adresse de départ",
  finishAddress: "Adresse d'arrivée",
  parkings: "Parkings",
  shuttleLines: "Navettes",
  programme: "Programme",
  runnerInfo: "Infos coureur",
};

export const ORGANIZER_IMPORT_SOURCE_ROLE_LABELS: Record<OrganizerImportSourceRole, string> = {
  event_overview: "page générale de l’événement",
  format_page: "page d’un format",
  regulation: "règlement",
  schedule: "programme ou horaires",
  logistics: "informations pratiques",
  roadbook: "roadbook",
  registration: "inscriptions",
  results_archive: "résultats ou archives",
  other: "autre source officielle",
  unusable: "source inexploitable",
};

const normalizeName = (value: string) => value
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

/** Sources handed to the model: fetched pages, PDFs linked from the site, then uploaded documents. */
export function buildExtractionSources(
  pages: OrganizerOfficialSourceDocument[],
  documents: OrganizerDocumentSource[]
): ExtractionSource[] {
  const toSource = (page: OrganizerOfficialSourceDocument): ExtractionSource => ({
    sourceId: page.url,
    kind: /\.pdf(?:$|[?#])/i.test(page.url) ? "document" : "page",
    label: (page.title?.trim() || page.url).slice(0, 200),
    url: page.url,
    text: page.text,
    pages: [],
    native: null,
  });
  const documentSources: ExtractionSource[] = documents.flatMap((document): ExtractionSource[] => {
    if (document.status === "rejected") return [];
    if (document.status === "text") {
      const text = document.pages.length > 0
        ? document.pages.map((page) => `[page ${page.page}]\n${page.text}`).join("\n\n")
        : document.text;
      return [{ sourceId: document.sourceId, kind: "document", label: document.fileName, url: null, text, pages: document.pages, native: null }];
    }
    return [{
      sourceId: document.sourceId,
      kind: "document",
      label: document.fileName,
      url: null,
      text: null,
      pages: [],
      native: { mediaType: document.mediaType, data: document.data, pageCount: document.pageCount },
    }];
  });
  // What the organizer supplied comes first (typed pages, uploaded files), then what was found by following links.
  return [
    ...pages.filter((page) => page.discovery !== "discovered").map(toSource),
    ...documentSources,
    ...pages.filter((page) => page.discovery === "discovered").map(toSource),
  ];
}

const claimSource = (ref: ExtractedRef, sources: ExtractionSource[]): SourceClaim["source"] => {
  const source = sources[ref.sourceIndex];
  return {
    sourceId: source?.sourceId ?? `source:${ref.sourceIndex}`,
    kind: !ref.verified ? "ocr" : source?.kind === "page" ? "official-page" : "official-document",
    label: (source?.label || "Source officielle").slice(0, 300),
    url: source?.url ?? null,
    page: ref.page,
    edition: null,
  };
};

const factValue = (fact: ExtractedFact): OrganizerImportClaimValue => {
  if (Array.isArray(fact.value)) {
    return fact.value.map((station): OrganizerImportAidStationClaim => ({
      name: station.name,
      distanceKm: station.distanceKm,
      waterRefill: station.waterRefill,
      solidRefill: station.solidRefill,
      assistanceAllowed: station.assistanceAllowed,
      details: station.details,
    }));
  }
  return fact.value;
};

const factToClaim = (
  fact: ExtractedFact,
  scope: SourceClaim["scope"],
  sources: ExtractionSource[]
): SourceClaim => createSourceClaim({
  scope,
  field: fact.field as OrganizerImportClaimField,
  value: factValue(fact),
  source: claimSource(fact.ref, sources),
  evidence: fact.ref.quote.slice(0, 2_000),
  // An unverified reading (scan, image) is never preselected: the review requires "high".
  confidence: fact.ref.verified ? "high" : "low",
  claimRole: "candidate",
});

const REQUIRED_CANDIDATE_FIELDS: OrganizerImportClaimField[] = ["name", "raceDate", "locationText", "distanceKm"];

const completenessOf = (claims: SourceClaim[]) => ({
  knownRequiredFields: REQUIRED_CANDIDATE_FIELDS.filter((field) => claims.some((claim) => claim.field === field)),
  missingRequiredFields: REQUIRED_CANDIDATE_FIELDS.filter((field) => !claims.some((claim) => claim.field === field)),
});

export type ExistingEditionRace = OrganizerImportExistingRace & { id: string; name: string };

/** One format candidate per format the model reported, carrying every fact scoped to it. */
export function buildExtractionCandidates(
  extraction: GroundedExtraction,
  sources: ExtractionSource[],
  existingRaces: ExistingEditionRace[]
): FormatCandidate[] {
  return extraction.formats.map((format) => {
    const candidateKey = `ai:${format.index}:${normalizeName(format.name).slice(0, 200) || "format"}`;
    const scope = { kind: "format" as const, scopeKey: candidateKey };
    const nameClaim = createSourceClaim({
      scope,
      field: "name",
      value: format.name,
      source: claimSource(format.ref, sources),
      evidence: format.ref.quote.slice(0, 2_000),
      confidence: format.ref.verified ? "high" : "low",
      claimRole: "candidate",
    });
    const claims = [
      nameClaim,
      ...extraction.facts
        .filter((fact) => fact.scope === "format" && fact.formatIndex === format.index)
        .map((fact) => factToClaim(fact, scope, sources)),
    ].slice(0, 100);
    const names = [format.name, ...format.aliases];
    const normalizedNames = new Set(names.map(normalizeName));
    const byName = existingRaces.filter((race) =>
      [race.name, race.seriesName ?? ""].map(normalizeName).filter(Boolean).some((name) => normalizedNames.has(name))
    );
    const byModel = format.matchesExisting
      ? existingRaces.filter((race) => normalizeName(race.name) === normalizeName(format.matchesExisting!))
      : [];
    const suggested = byName.length === 1 ? byName[0] : byModel.length === 1 ? byModel[0] : null;
    const raceDate = claims.find((claim) => claim.field === "raceDate" && typeof claim.value === "string")?.value;
    return formatCandidateSchema.parse({
      candidateKey,
      detectionKeys: [candidateKey],
      names,
      proposedName: format.name,
      edition: {
        date: typeof raceDate === "string" ? raceDate : null,
        year: typeof raceDate === "string" ? raceDate.slice(0, 4) : null,
      },
      existenceConfidence: format.ref.verified ? "high" : "low",
      evidence: [{ ...claimSource(format.ref, sources), evidence: format.ref.quote.slice(0, 2_000) }],
      claims,
      completeness: completenessOf(claims),
      suggestedExistingRaceId: suggested?.id ?? null,
    });
  });
}

/**
 * Formats the scraper found from a structured source (a provider page, a GPX track, schema.org
 * data). Its heading and prose heuristics are superseded by the model's reading and would only
 * add near-duplicates, so they are kept only when the model reading is unavailable.
 */
export function buildScraperCandidates(
  preview: OrganizerWebsiteImportPreview,
  existingRaces: ExistingEditionRace[],
  options: { structuredOnly: boolean }
): FormatCandidate[] {
  const candidates = buildFormatCandidates(preview, existingRaces);
  if (!options.structuredOnly || preview.source.provider !== "generic") return candidates;
  const structuredKeys = new Set(preview.races
    .filter((race) => race.hasReliableGpx || Boolean(race.gpxContent) ||
      race.assessment?.findings.some((finding) => /json.?ld|structured|gpx/i.test(finding.sourceLabel ?? "")))
    .map((race) => race.key));
  return candidates.filter((candidate) => structuredKeys.has(candidate.candidateKey));
}

/** Folds scraper candidates into the model's when they name the same format; the rest are appended. */
export function mergeFormatCandidates(base: FormatCandidate[], additions: FormatCandidate[]): FormatCandidate[] {
  const merged = [...base];
  for (const addition of additions) {
    const additionNames = new Set(addition.names.map(normalizeName));
    const targetIndex = merged.findIndex((target) => target.names.some((name) => additionNames.has(normalizeName(name))));
    if (targetIndex < 0) {
      merged.push(addition);
      continue;
    }
    const target = merged[targetIndex];
    const rescoped = addition.claims.map((claim) => createSourceClaim({ ...claim, scope: { kind: "format", scopeKey: target.candidateKey } }));
    const claims = [...target.claims, ...rescoped]
      .filter((claim, index, all) => all.findIndex((other) => other.claimId === claim.claimId) === index)
      .slice(0, 100);
    merged[targetIndex] = formatCandidateSchema.parse({
      ...target,
      detectionKeys: Array.from(new Set([...target.detectionKeys, ...addition.detectionKeys])).slice(0, 30),
      names: Array.from(new Set([...target.names, ...addition.names])).slice(0, 30),
      existenceConfidence: target.existenceConfidence === "high" || addition.existenceConfidence === "high" ? "high" : target.existenceConfidence,
      evidence: [...target.evidence, ...addition.evidence].slice(0, 30),
      claims,
      completeness: completenessOf(claims),
      suggestedExistingRaceId: target.suggestedExistingRaceId ?? addition.suggestedExistingRaceId,
    });
  }
  return merged.slice(0, 30);
}

/** Event-level claims, plus the claims that apply to every format (stored per format, read once). */
export function buildExtractionEventClaims(extraction: GroundedExtraction, sources: ExtractionSource[]): {
  eventClaims: SourceClaim[];
  sharedFormatClaims: SourceClaim[];
} {
  const eventFacts = extraction.facts.filter((fact) => fact.scope === "event");
  const dedupe = (claims: SourceClaim[]) => [...new Map(claims.map((claim) => [claim.claimId, claim])).values()];
  return {
    eventClaims: dedupe(eventFacts
      .filter((fact) => fact.field !== "runnerInfo")
      .map((fact) => factToClaim(fact, { kind: "event", scopeKey: "event" }, sources))).slice(0, 100),
    sharedFormatClaims: dedupe(eventFacts
      .filter((fact) => fact.field === "runnerInfo")
      .map((fact) => factToClaim(fact, { kind: "format", scopeKey: ALL_FORMATS_SCOPE_KEY }, sources))).slice(0, 10),
  };
}

export function buildSourceAudit(extraction: GroundedExtraction, sources: ExtractionSource[]) {
  return sources.map((source, index) => {
    const role = extraction.sources.find((entry) => entry.sourceIndex === index)?.role ?? "other";
    return {
      sourceUrl: source.url,
      title: source.label,
      role,
      roleLabel: ORGANIZER_IMPORT_SOURCE_ROLE_LABELS[role],
      /** False for a scan or an image: what was read there could not be checked against text. */
      verifiable: Boolean(source.text),
      editionYear: extraction.sources.find((entry) => entry.sourceIndex === index)?.editionYear ?? null,
      assertionCount: extraction.facts.filter((fact) => fact.ref.sourceIndex === index).length,
    };
  });
}

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** Lines the review shows for a whole-value field (a block or the aid-station list); null for scalars. */
export function describeClaimValue(value: OrganizerImportClaimValue): string[] | null {
  if (isOrganizerImportBlockValue(value)) return value.lines;
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object") {
    return (value as OrganizerImportAidStationClaim[]).map((station) => {
      const refills = [
        station.waterRefill === true && "eau",
        station.solidRefill === true && "solide",
        station.assistanceAllowed === true && "assistance",
      ].filter(Boolean).join(", ");
      return [`km ${numberFormat.format(station.distanceKm)} — ${station.name}`, refills || null, describeImportAidStationDetails(station.details)]
        .filter(Boolean)
        .join(" · ")
        .slice(0, 400);
    }).slice(0, 80);
  }
  return null;
}

type CurrentAidStation = { name: string; km: number; water_available?: boolean | null; solid_available?: boolean | null; assistance_allowed?: boolean | null };

export function currentEventValues(event: { name: string; location?: string | null }, details: OrganizerEventDetails): OrganizerImportFieldValues {
  return {
    name: event.name,
    location: event.location ?? undefined,
    officialWebsiteUrl: details.officialWebsiteUrl ?? undefined,
    instagramUrl: details.instagramUrl ?? undefined,
    facebookUrl: details.facebookUrl ?? undefined,
    startAddress: details.access.startAddress ?? details.access.startLocation.label ?? undefined,
    finishAddress: details.access.finishAddress ?? details.access.finishLocation.label ?? undefined,
    ...currentEventBlocks(details),
  };
}

export function currentRaceValues(
  race: {
    name: string;
    series_name: string;
    race_date?: string | null;
    location_text?: string | null;
    distance_km: number;
    elevation_gain_m: number | null;
    elevation_loss_m?: number | null;
    external_site_url?: string | null;
    thumbnail_url?: string | null;
    gpx_storage_path?: string | null;
    missing_required_fields: string[];
    data_status?: string | null;
    race_aid_stations?: CurrentAidStation[] | null;
  },
  details: OrganizerRaceDetails
): OrganizerImportFieldValues {
  const missing = new Set(race.missing_required_fields);
  // A draft is created with 0 as a placeholder: it is "not known yet", not a flat course.
  const gainIsPlaceholder = missing.has("elevation_gain_m") || (race.data_status === "draft" && !race.elevation_gain_m);
  const stations = [...(race.race_aid_stations ?? [])].sort((left, right) => left.km - right.km);
  return {
    name: race.name,
    seriesName: race.series_name,
    raceDate: missing.has("race_date") ? undefined : race.race_date ?? undefined,
    locationText: race.location_text ?? undefined,
    distanceKm: missing.has("distance_km") ? undefined : race.distance_km,
    elevationGainM: gainIsPlaceholder ? undefined : race.elevation_gain_m ?? undefined,
    elevationLossM: race.elevation_loss_m || undefined,
    externalSiteUrl: race.external_site_url ?? undefined,
    thumbnailUrl: race.thumbnail_url ?? undefined,
    gpx: race.gpx_storage_path ? true : undefined,
    startTime: details.schedule.startTime ?? undefined,
    finishCutoffTime: details.schedule.finishCutoffTime ?? undefined,
    aidStations: stations.length > 0
      ? stations.map((station) => ({
          name: station.name,
          distanceKm: Number(station.km),
          waterRefill: station.water_available ?? null,
          solidRefill: station.solid_available ?? null,
          assistanceAllowed: station.assistance_allowed ?? null,
        }))
      : undefined,
    mandatoryEquipment: details.mandatoryEquipment.overrideEnabled ? currentEquipmentBlock(details.mandatoryEquipment) ?? undefined : undefined,
    bibPickup: details.bibPickup.overrideEnabled ? currentBibPickupBlock(details.bibPickup) ?? undefined : undefined,
    runnerInfo: currentRunnerInfoBlock(details.runnerInfo) ?? undefined,
  };
}

export type SelectedValue = { field: string; value: OrganizerImportClaimValue };

/** Applies the event-level values the organizer accepted. Returns only what changed. */
export function applyEventSelections(details: OrganizerEventDetails, selections: SelectedValue[]): {
  patch: { name?: string; location?: string };
  details: OrganizerEventDetails | null;
} {
  const patch: { name?: string; location?: string } = {};
  let next = details;
  let changed = false;
  const update = (updater: (current: OrganizerEventDetails) => OrganizerEventDetails) => {
    next = updater(next);
    changed = true;
  };
  for (const { field, value } of selections) {
    if (field === "name" && typeof value === "string") patch.name = value;
    if (field === "location" && typeof value === "string") patch.location = value;
    if ((field === "officialWebsiteUrl" || field === "instagramUrl" || field === "facebookUrl") && typeof value === "string") {
      const url = normalizeImportUrl(value);
      if (url) update((current) => ({ ...current, [field]: url }));
    }
    if (field === "startAddress" && typeof value === "string") {
      update((current) => ({
        ...current,
        access: {
          ...current.access,
          startAddress: value,
          startLocation: current.access.startLocation.label ? current.access.startLocation : { ...current.access.startLocation, label: value, source: "manual" },
        },
      }));
    }
    if (field === "finishAddress" && typeof value === "string") {
      update((current) => ({
        ...current,
        access: {
          ...current.access,
          finishAddress: value,
          finishLocation: current.access.finishLocation.label ? current.access.finishLocation : { ...current.access.finishLocation, label: value, source: "manual" },
        },
      }));
    }
    const contact = field === "emergencyContact" ? parseOrganizerImportBlockData("emergencyContact", value) : null;
    if (contact) update((current) => ({ ...current, emergencyContact: { name: contact.name ?? current.emergencyContact.name, phone: contact.phone ?? current.emergencyContact.phone } }));
    const equipment = field === "mandatoryEquipment" ? parseOrganizerImportBlockData("mandatoryEquipment", value) : null;
    if (equipment) update((current) => ({ ...current, mandatoryEquipment: applyImportEquipment(current.mandatoryEquipment, equipment) }));
    const bibPickup = field === "bibPickup" ? parseOrganizerImportBlockData("bibPickup", value) : null;
    if (bibPickup) update((current) => ({ ...current, bibPickup: applyImportBibPickup(current.bibPickup, bibPickup) }));
    const parkings = field === "parkings" ? parseOrganizerImportBlockData("parkings", value) : null;
    if (parkings) update((current) => ({ ...current, access: applyImportParkings(current.access, parkings) }));
    const shuttleLines = field === "shuttleLines" ? parseOrganizerImportBlockData("shuttleLines", value) : null;
    if (shuttleLines) update((current) => ({ ...current, access: applyImportShuttleLines(current.access, shuttleLines) }));
    const programme = field === "programme" ? parseOrganizerImportBlockData("programme", value) : null;
    if (programme) update((current) => ({ ...current, programme: applyImportProgramme(programme) }));
  }
  return { patch, details: changed ? next : null };
}

const DIRECT_RACE_FIELDS: Partial<Record<string, string>> = {
  name: "name",
  seriesName: "seriesName",
  raceDate: "raceDate",
  distanceKm: "distanceKm",
  elevationGainM: "elevationGainM",
  elevationLossM: "elevationLossM",
  externalSiteUrl: "externalSiteUrl",
  locationText: "locationText",
  thumbnailUrl: "thumbnailUrl",
};

/** Applies the format-level values the organizer accepted (everything except the GPX upload). */
export function applyRaceSelections(details: OrganizerRaceDetails, selections: SelectedValue[]): {
  fields: Record<string, unknown>;
  details: OrganizerRaceDetails | null;
} {
  const fields: Record<string, unknown> = {};
  let next = details;
  let changed = false;
  const update = (updater: (current: OrganizerRaceDetails) => OrganizerRaceDetails) => {
    next = updater(next);
    changed = true;
  };
  for (const { field, value } of selections) {
    const direct = DIRECT_RACE_FIELDS[field];
    if (direct && (typeof value === "string" || typeof value === "number")) {
      if (field === "externalSiteUrl" || field === "thumbnailUrl") {
        const url = typeof value === "string" ? normalizeImportUrl(value) : null;
        if (url) fields[direct] = url;
      } else {
        fields[direct] = value;
      }
    }
    if (field === "aidStations" && Array.isArray(value) && value.every((station) => typeof station === "object" && station !== null)) {
      fields.aidStations = (value as OrganizerImportAidStationClaim[]).map((station, index) => ({
        name: station.name,
        distanceKm: station.distanceKm,
        ...(typeof station.waterRefill === "boolean" ? { waterRefill: station.waterRefill } : {}),
        ...(typeof station.solidRefill === "boolean" ? { solidRefill: station.solidRefill } : {}),
        ...(typeof station.assistanceAllowed === "boolean" ? { assistanceAllowed: station.assistanceAllowed } : {}),
        ...(station.details ? { organizerDetails: applyImportAidStationDetails(station.details) } : {}),
        orderIndex: index,
      }));
    }
    if (field === "startTime" && typeof value === "string") update((current) => ({ ...current, schedule: { ...current.schedule, startTime: value } }));
    if (field === "finishCutoffTime" && typeof value === "string") update((current) => ({ ...current, schedule: { ...current.schedule, finishCutoffTime: value } }));
    const equipment = field === "mandatoryEquipment" ? parseOrganizerImportBlockData("mandatoryEquipment", value) : null;
    if (equipment) update((current) => ({ ...current, mandatoryEquipment: { ...applyImportEquipment(current.mandatoryEquipment, equipment), overrideEnabled: true } }));
    const bibPickup = field === "bibPickup" ? parseOrganizerImportBlockData("bibPickup", value) : null;
    if (bibPickup) update((current) => ({ ...current, bibPickup: { ...applyImportBibPickup(current.bibPickup, bibPickup), overrideEnabled: true } }));
    const runnerInfo = field === "runnerInfo" ? parseOrganizerImportBlockData("runnerInfo", value) : null;
    if (runnerInfo) update((current) => ({ ...current, runnerInfo: applyImportRunnerInfo(current.runnerInfo, runnerInfo) }));
  }
  return { fields, details: changed ? next : null };
}
