import { withAdminAudit, auditBody, pickAuditFields, shortAuditId } from "../../../../../../lib/admin-audit-log";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimitAsync, withSecurityHeaders } from "../../../../../../lib/http";
import {
  jsonError,
  requireEventOrganizer,
  requireOrganizerAuth,
  serviceHeaders,
  type OrganizerAuth,
  uuidParamSchema,
} from "../../../../../../lib/organizer";
import {
  convertOrganizerLegacyBlock,
  OrganizerLegacyConversionError,
  organizerLegacyBlockSchema,
} from "../../../../../../lib/organizer-legacy-conversion";
import {
  buildOrganizerWebsiteImportAnalysis,
  OrganizerWebsiteImportError,
  type OrganizerWebsiteImportAnalysis,
  type OrganizerWebsiteImportRace,
} from "../../../../../../lib/organizer-website-import";
import { parseOrganizerEventDetails, parseOrganizerRaceDetails } from "../../../../../../lib/organizer-dashboard-details";
import {
  extractOrganizerDocument,
  ORGANIZER_DOCUMENT_MAX_BYTES,
  ORGANIZER_DOCUMENT_MAX_COUNT,
  ORGANIZER_DOCUMENT_MEDIA_TYPES,
  validateOrganizerDocument,
  type OrganizerDocumentSource,
} from "../../../../../../lib/organizer-document-import";
import {
  createOrganizerImportSession,
  deleteOrganizerImportSession,
  discardOrganizerImportSession,
  loadOrganizerImportSession,
  organizerImportSourceManifestSchema,
  updateOrganizerImportSession,
} from "../../../../../../lib/organizer-import-sessions";
import {
  buildSourceClaims,
  createSourceClaim,
  fieldResolutionSchema,
  formatCandidateSchema,
  groupClaimsIntoFieldResolutions,
  organizerImportClaimValueSchema,
  sourceClaimSchema,
  type FieldResolution,
  type OrganizerImportClaimField,
  type SourceClaim,
} from "../../../../../../lib/organizer-import-engine";
import {
  extractOrganizerImportFacts,
  prepareExtractionSources,
  recommendConflictResolutions,
  type ExtractionOutcome,
} from "../../../../../../lib/organizer-import-extraction";
import {
  claimOrganizerImportUsage,
  finishOrganizerImportUsage,
  getOrganizerImportQuota,
  markOrganizerImportUsageApplied,
} from "../../../../../../lib/organizer-import-quota";
import {
  ALL_FORMATS_SCOPE_KEY,
  applyEventSelections,
  applyRaceSelections,
  buildExtractionCandidates,
  buildExtractionEventClaims,
  buildExtractionSources,
  buildScraperCandidates,
  buildSourceAudit,
  currentEventValues,
  currentRaceValues,
  describeClaimValue,
  mergeFormatCandidates,
  ORGANIZER_IMPORT_EVENT_FIELDS,
  ORGANIZER_IMPORT_FIELD_LABELS,
  ORGANIZER_IMPORT_FORMAT_FIELDS,
  type SelectedValue,
} from "../../../../../../lib/organizer-import-workflow";
import { isAdminUser } from "../../../../../../lib/supabase";

/**
 * Assisted import of an edition from the organizer's own sources (site pages, PDFs, images).
 *
 * discover-formats  fetch the sources, read them once with Claude, list the formats found
 * confirm-formats   the organizer keeps, binds or ignores each format (drafts are created)
 * analyze-fields    every field: current value beside the values read, with source and quote
 * apply-fields      writes only the values the organizer ticked, into drafts, never publishing
 *
 * Open to every organizer of the event, three analyses per account and rolling 24 hours.
 * The model never writes: it reports values, the server checks each quote against its source,
 * and what is applied is read back from a snapshot signed at analysis time.
 */

export const runtime = "nodejs";
// One analysis fetches up to a dozen pages and waits for one model reading (about a minute).
export const maxDuration = 300;

const SESSION_TTL_MS = 2 * 60 * 60_000;
const EXTRACTION_TIMEOUT_MS = 210_000;

const temporaryDocumentReferenceSchema = z.object({
  path: z.string().trim().min(1).max(240),
  fileName: z.string().trim().min(1).max(200),
  mediaType: z.enum(ORGANIZER_DOCUMENT_MEDIA_TYPES),
  sizeBytes: z.number().int().positive().max(ORGANIZER_DOCUMENT_MAX_BYTES),
});

const httpUrlSchema = z.string().trim().url().max(2_048).refine((value) => /^https?:\/\//i.test(value), "http(s) only");

const workflowConfirmedFormatSchema = z.object({
  candidateKeys: z.array(z.string().trim().min(1).max(300)).max(30),
  mode: z.enum(["create", "bind-existing", "ignore"]),
  targetRaceId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(300),
});

const workflowFieldSelectionSchema = z.object({
  scope: z.enum(["event", "format"]),
  raceId: z.string().uuid().nullable().optional(),
  field: z.string().trim().min(1).max(100),
  decision: z.enum(["claim", "keep", "missing"]),
  claimId: z.string().trim().min(1).max(300).nullable().optional(),
}).superRefine((selection, context) => {
  if (selection.scope === "format" && !selection.raceId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["raceId"], message: "Un format exige une cible." });
  }
  if (selection.decision === "claim" && !selection.claimId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["claimId"], message: "Une valeur exige une source." });
  }
});

const workflowRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("quota") }),
  z.object({
    action: z.literal("discover-formats"),
    editionId: z.string().uuid(),
    url: z.union([httpUrlSchema, z.literal("")]).default(""),
    additionalUrls: z.array(httpUrlSchema).max(12).default([]),
    documents: z.array(temporaryDocumentReferenceSchema).max(ORGANIZER_DOCUMENT_MAX_COUNT).default([]),
  }),
  z.object({
    action: z.literal("confirm-formats"),
    sessionId: z.string().uuid(),
    discoverySnapshot: z.unknown(),
    discoverySignature: z.string().regex(/^[a-f0-9]{64}$/),
    confirmedFormats: z.array(workflowConfirmedFormatSchema).max(30),
  }),
  z.object({ action: z.literal("analyze-fields"), sessionId: z.string().uuid() }),
  z.object({
    action: z.literal("apply-fields"),
    sessionId: z.string().uuid(),
    fieldSnapshot: z.unknown(),
    fieldSignature: z.string().regex(/^[a-f0-9]{64}$/),
    selections: z.array(workflowFieldSelectionSchema).max(500),
  }),
  z.object({ action: z.literal("cancel"), sessionId: z.string().uuid() }),
]);

const legacyConversionRequestSchema = z.object({
  action: z.literal("convert-legacy-block"),
  editionId: z.string().uuid(),
  block: organizerLegacyBlockSchema,
  text: z.string().trim().min(1).max(12_000),
});

type WorkflowRequest = z.infer<typeof workflowRequestSchema>;

const canonicalizeWorkflowValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonicalizeWorkflowValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, child]) => [key, canonicalizeWorkflowValue(child)])
    );
  }
  return value;
};

const serializeWorkflowValue = (value: unknown) => JSON.stringify(canonicalizeWorkflowValue(value));

const signWorkflowSnapshot = (kind: "discovery" | "fields", value: unknown, secret: string) =>
  createHmac("sha256", secret).update(`${kind}:`).update(serializeWorkflowValue(value)).digest("hex");

const verifyWorkflowSnapshot = (kind: "discovery" | "fields", value: unknown, signature: string, secret: string) => {
  const expected = Buffer.from(signWorkflowSnapshot(kind, value, secret), "hex");
  const provided = Buffer.from(signature, "hex");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
};

/**
 * Everything read during discovery, signed and kept in the session: the field analysis reuses
 * it instead of fetching the site or calling the model a second time.
 */
const workflowDiscoverySnapshotSchema = z.object({
  version: z.literal(3),
  eventId: z.string().uuid(),
  editionId: z.string().uuid(),
  expiresAt: z.string().datetime(),
  candidates: z.array(formatCandidateSchema).max(30),
  eventClaims: z.array(sourceClaimSchema).max(120).default([]),
  sharedFormatClaims: z.array(sourceClaimSchema).max(10).default([]),
});

const workflowPublicClaimSchema = z.object({
  id: z.string().trim().min(1).max(500),
  value: organizerImportClaimValueSchema,
  /** Readable lines for a whole-value field (a block, the aid-station list); null for a scalar. */
  lines: z.array(z.string().max(400)).max(80).nullable(),
  /** False when the value was read from a scan or an image and could not be checked against text. */
  verified: z.boolean(),
  source: z.object({
    kind: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(300),
    url: z.string().url().nullable(),
    fileName: z.string().nullable(),
    page: z.number().int().positive().nullable(),
    editionYear: z.string().nullable(),
  }),
  evidence: z.array(z.string().trim().min(1).max(2_000)).max(8),
  confidence: z.enum(["high", "medium", "low"]),
});

const workflowPublicResolutionSchema = z.object({
  field: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(200),
  reason: z.string().trim().min(1).max(1_000),
  currentValue: organizerImportClaimValueSchema,
  currentLines: z.array(z.string().max(400)).max(80).nullable(),
  claims: z.array(workflowPublicClaimSchema).max(100),
  recommendedClaimId: z.string().nullable(),
  status: z.enum(["safe", "review", "conflict", "missing"]),
});

const workflowFieldReportSchema = z.object({
  scope: z.enum(["event", "format"]),
  raceId: z.string().uuid().nullable(),
  name: z.string().trim().min(1).max(300),
  resolutions: z.array(workflowPublicResolutionSchema).max(100),
  /** Labels of the fields the sources confirm as they already are: nothing to decide, shown as a count. */
  unchanged: z.array(z.string().max(200)).max(100),
});

const workflowFieldSnapshotSchema = z.object({
  version: z.literal(3),
  eventId: z.string().uuid(),
  editionId: z.string().uuid(),
  sessionId: z.string().uuid(),
  expiresAt: z.string().datetime(),
  eventReport: workflowFieldReportSchema,
  formatReports: z.array(workflowFieldReportSchema).max(30),
});

const workflowConfirmedSessionFormatSchema = z.object({
  formatKey: z.string().trim().min(1).max(300),
  candidateKeys: z.array(z.string().trim().min(1).max(300)).max(30),
  raceId: z.string().uuid(),
  name: z.string().trim().min(1).max(300),
  mode: z.enum(["create", "bind-existing"]),
  dataStatus: z.enum(["draft", "complete"]),
  missingRequiredFields: z.array(z.enum(["race_date", "location", "distance_km", "source_url"])),
});

const confirmFormatsRpcResponseSchema = z.object({
  sessionId: z.string().uuid(),
  formats: z.array(z.object({
    formatKey: z.string(),
    raceId: z.string().uuid(),
    name: z.string(),
    mode: z.enum(["create", "bind-existing"]),
    dataStatus: z.enum(["draft", "complete"]),
    missingRequiredFields: z.array(z.enum(["race_date", "location", "distance_km", "source_url"])),
  })),
  createdCount: z.number().int().nonnegative(),
  boundExistingCount: z.number().int().nonnegative(),
});

const applyFieldsRpcResponseSchema = z.object({
  sessionId: z.string().uuid(),
  formatsUpdated: z.number().int().nonnegative(),
  draftsRemaining: z.number().int().nonnegative(),
  formatsCompleted: z.number().int().nonnegative(),
});

const eventContextSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  location: z.string().nullable().optional(),
  race_date: z.string().nullable().optional(),
  organizer_details: z.unknown().nullable().optional(),
  race_event_editions: z.array(z.object({
    id: z.string().uuid(),
    edition_year: z.number().int(),
    start_date: z.string(),
    end_date: z.string(),
    is_current: z.boolean(),
  })).nullable().optional(),
  races: z
    .array(
      z.object({
        id: z.string().uuid(),
        edition_id: z.string().uuid().nullable().optional(),
        edition_group_id: z.string().uuid(),
        series_name: z.string(),
        name: z.string(),
        race_date: z.string().nullable().optional(),
        distance_km: z.number(),
        elevation_gain_m: z.number().nullable(),
        elevation_loss_m: z.number().nullable().optional(),
        external_site_url: z.string().nullable().optional(),
        location_text: z.string().nullable().optional(),
        thumbnail_url: z.string().nullable().optional(),
        gpx_storage_path: z.string().nullable().optional(),
        organizer_details: z.unknown().nullable().optional(),
        is_live: z.boolean(),
        data_status: z.enum(["draft", "complete"]).optional().default("complete"),
        missing_required_fields: z.array(z.string()).optional().default([]),
        race_aid_stations: z.array(z.object({
          name: z.string(),
          km: z.coerce.number(),
          water_available: z.boolean().nullable().optional(),
          solid_available: z.boolean().nullable().optional(),
          assistance_allowed: z.boolean().nullable().optional(),
        })).nullable().optional(),
      })
    )
    .nullable()
    .optional(),
});

type EventContext = z.infer<typeof eventContextSchema>;
type EventRace = NonNullable<EventContext["races"]>[number];
type DocumentReference = z.infer<typeof temporaryDocumentReferenceSchema>;

const loadEventContext = async (serviceConfig: OrganizerAuth["serviceConfig"], eventId: string) => {
  const response = await fetch(
    `${serviceConfig.supabaseUrl}/rest/v1/race_events?id=eq.${eventId}&select=id,name,location,race_date,organizer_details,race_event_editions(id,edition_year,start_date,end_date,is_current),races(id,edition_id,edition_group_id,series_name,name,race_date,distance_km,elevation_gain_m,elevation_loss_m,external_site_url,location_text,thumbnail_url,gpx_storage_path,organizer_details,is_live,data_status,missing_required_fields,race_aid_stations(name,km,water_available,solid_available,assistance_allowed))&limit=1`,
    { headers: serviceHeaders(serviceConfig, ""), cache: "no-store" }
  );
  if (!response.ok) {
    console.error("Unable to load organizer event import context", await response.text());
    return null;
  }
  return z.array(eventContextSchema).parse(await response.json())[0] ?? null;
};

const editionRacesOf = (event: EventContext, edition: { id: string; edition_year: number }) =>
  (event.races ?? []).filter((race) =>
    race.edition_id === edition.id || (!race.edition_id && race.race_date?.slice(0, 4) === String(edition.edition_year))
  );

const loadTemporaryDocuments = async (auth: OrganizerAuth, references: DocumentReference[]): Promise<OrganizerDocumentSource[]> =>
  Promise.all(references.map(async (reference, index) => {
    // Uploads land in a folder named after the uploader: a path outside it is someone else's file.
    if (!reference.path.startsWith(`${auth.user.id}/`)) {
      throw new OrganizerWebsiteImportError("AUTH_FAILED", "Document temporaire non autorisé.");
    }
    const response = await fetch(
      `${auth.serviceConfig.supabaseUrl}/storage/v1/object/organizer-imports/${reference.path}`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!response.ok) throw new OrganizerWebsiteImportError("INVALID_DATA", "Impossible de récupérer un document temporaire.");
    const data = await response.arrayBuffer();
    const file = { name: reference.fileName, type: reference.mediaType, size: data.byteLength, arrayBuffer: async () => data };
    const validationError = validateOrganizerDocument(file);
    if (validationError) throw new OrganizerWebsiteImportError("INVALID_DATA", validationError);
    return extractOrganizerDocument(file, `document:${index}:${reference.fileName}`);
  }));

const deleteTemporaryDocuments = async (auth: OrganizerAuth, references: DocumentReference[]) => {
  await Promise.all(
    references
      .filter((reference) => reference.path.startsWith(`${auth.user.id}/`))
      .map((reference) =>
        fetch(`${auth.serviceConfig.supabaseUrl}/storage/v1/object/organizer-imports/${reference.path}`, {
          method: "DELETE",
          headers: serviceHeaders(auth.serviceConfig, ""),
          cache: "no-store",
        }).catch(() => null)
      )
  );
};

const invokeOrganizerImportRpc = async <Schema extends z.ZodTypeAny>(
  auth: OrganizerAuth,
  name: "confirm_organizer_import_formats" | "apply_organizer_import_field_patches",
  payload: Record<string, unknown>,
  schema: Schema
): Promise<z.infer<Schema>> => {
  const response = await fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: serviceHeaders(auth.serviceConfig),
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!response.ok) {
    console.error(`Unable to execute ${name}`, await response.text());
    throw new OrganizerWebsiteImportError("INVALID_DATA", "Impossible d'appliquer l'étape d'import.");
  }
  return schema.parse(await response.json());
};

const uploadRaceGpx = async (
  serviceConfig: OrganizerAuth["serviceConfig"],
  eventId: string,
  raceId: string,
  race: OrganizerWebsiteImportRace
) => {
  if (!race.gpxContent) return null;
  const storagePath = `organizer/${eventId}/${raceId}/website-import-${Date.now()}.gpx`;
  const uploadResponse = await fetch(`${serviceConfig.supabaseUrl}/storage/v1/object/race-gpx/${storagePath}`, {
    method: "POST",
    headers: {
      apikey: serviceConfig.supabaseServiceRoleKey,
      Authorization: `Bearer ${serviceConfig.supabaseServiceRoleKey}`,
      "Content-Type": "application/gpx+xml",
      "x-upsert": "true",
    },
    body: race.gpxContent,
    cache: "no-store",
  });
  if (!uploadResponse.ok) {
    console.error("Unable to upload organizer website import GPX", await uploadResponse.text());
    throw new Error("Unable to upload GPX.");
  }
  return storagePath;
};

const emptyAnalysis = (): OrganizerWebsiteImportAnalysis => ({
  preview: {
    source: { provider: "generic", url: "", label: "Documents fournis" },
    event: {
      name: null,
      location: null,
      raceDate: null,
      officialWebsiteUrl: null,
      thumbnailUrl: null,
      logistics: { mandatoryEquipment: [], shuttles: null, startAddress: null, officialParkings: null },
    },
    races: [],
    missingFields: [],
    warnings: [],
    canApply: false,
  },
  sourceDocuments: [],
});

/** The site as the scraper sees it: fetched pages, plus the formats it can prove from GPX or structured data. */
const fetchWebsite = async (manifest: { url: string; additionalUrls: string[] }) => {
  const primaryUrl = manifest.url || manifest.additionalUrls[0] || "";
  if (!primaryUrl) return emptyAnalysis();
  const additionalUrls = manifest.url ? manifest.additionalUrls : manifest.additionalUrls.slice(1);
  return buildOrganizerWebsiteImportAnalysis(primaryUrl, { additionalUrls });
};

const SCRAPER_EVENT_FIELDS = new Set<OrganizerImportClaimField>(["name", "location", "officialWebsiteUrl"]);

const toWorkflowPublicClaim = (claim: SourceClaim): z.infer<typeof workflowPublicClaimSchema> => ({
  id: claim.claimId,
  value: claim.value,
  lines: describeClaimValue(claim.value),
  verified: claim.source.kind !== "ocr",
  source: {
    kind: claim.source.kind,
    label: claim.source.label,
    url: claim.source.url,
    fileName: claim.source.kind === "official-document" || claim.source.kind === "ocr" ? claim.source.label : null,
    page: claim.source.page,
    editionYear: claim.source.edition,
  },
  evidence: [claim.evidence],
  confidence: claim.confidence,
});

const buildWorkflowFieldReport = (
  scope: "event" | "format",
  raceId: string | null,
  name: string,
  fields: OrganizerImportClaimField[],
  resolutions: FieldResolution[]
): z.infer<typeof workflowFieldReportSchema> => {
  const scopeKey = scope === "event" ? "event" : raceId;
  const unchanged: string[] = [];
  return workflowFieldReportSchema.parse({
    scope,
    raceId,
    name,
    unchanged,
    resolutions: fields.flatMap((field) => {
      const resolution = resolutions.find(
        (candidate) => candidate.scope.kind === scope && candidate.scope.scopeKey === scopeKey && candidate.field === field
      );
      // A field nothing was read for is not shown: the review lists what the sources say.
      if (!resolution || resolution.claims.length === 0) return [];
      // Every source agrees with what is already saved: there is nothing to import.
      if (resolution.status === "resolved" && resolution.currentClaim) {
        unchanged.push(ORGANIZER_IMPORT_FIELD_LABELS[field] ?? field);
        return [];
      }
      const publicClaims = resolution.claims.map(toWorkflowPublicClaim);
      const recommendationIsApplicable = resolution.recommendedClaimId !== null &&
        publicClaims.some((claim) => claim.id === resolution.recommendedClaimId);
      const status = resolution.status === "conflict"
        ? "conflict" as const
        : resolution.canPreselect ? "safe" as const : "review" as const;
      const currentValue = resolution.currentClaim?.value ?? null;
      return [{
        field,
        label: ORGANIZER_IMPORT_FIELD_LABELS[field] ?? field,
        reason: resolution.reason,
        currentValue,
        currentLines: describeClaimValue(currentValue),
        claims: publicClaims,
        recommendedClaimId: recommendationIsApplicable ? resolution.recommendedClaimId : null,
        status,
      }];
    }),
  });
};

const applyConflictRecommendations = async (resolutions: FieldResolution[]) => {
  const conflicts = resolutions.filter((resolution) => resolution.status === "conflict" && resolution.requiresLlm);
  const { decisions, warning } = await recommendConflictResolutions(conflicts.map((resolution) => ({
    resolutionId: resolution.resolutionId,
    scope: resolution.scope.kind,
    field: resolution.field,
    claims: [...(resolution.currentClaim ? [resolution.currentClaim] : []), ...resolution.claims].map((claim) => ({
      claimId: claim.claimId,
      value: claim.value,
      source: `${claim.source.label}${claim.source.page ? ` (page ${claim.source.page})` : ""}`,
      evidence: claim.evidence.slice(0, 400),
      role: claim.claimRole,
    })),
    referenceClaims: resolution.referenceClaims.map((claim) => ({ value: claim.value, source: claim.source.label })),
  })));
  const decisionById = new Map(decisions.map((decision) => [decision.resolutionId, decision]));
  return {
    warnings: warning ? [warning] : [],
    resolutions: resolutions.map((resolution) => {
      const decision = decisionById.get(resolution.resolutionId);
      if (!decision) return resolution;
      return fieldResolutionSchema.parse({
        ...resolution,
        recommendedClaimId: decision.selectedClaimId,
        reason: `${resolution.reason} Suggestion : ${decision.rationale}`.slice(0, 500),
      });
    }),
  };
};

const workflowResponse = (body: Record<string, unknown>, status = 200) =>
  withSecurityHeaders(NextResponse.json(body, { status }));

const failureStatus = (error: unknown) => {
  const code = error instanceof Error && "code" in error ? (error as { code?: string }).code : null;
  return code === "FETCH_FAILED" ? 502 : code === "AUTH_REQUIRED" ? 403 : code === "AUTH_FAILED" ? 401 : code === "INVALID_URL" ? 400 : 422;
};

const handleDiscovery = async (
  auth: OrganizerAuth,
  event: EventContext,
  request: Extract<WorkflowRequest, { action: "discover-formats" }>,
  requestSignal: AbortSignal
) => {
  const edition = (event.race_event_editions ?? []).find((candidate) => candidate.id === request.editionId);
  if (!edition) return jsonError("L'édition sélectionnée est inconnue.", 404);
  const additionalUrls = Array.from(new Set(request.additionalUrls)).filter((url) => url !== request.url);
  if (!request.url && additionalUrls.length === 0 && request.documents.length === 0) {
    return jsonError("Ajoute au moins une URL ou un document officiel.", 400);
  }

  const exempt = isAdminUser(auth.user);
  const usage = await claimOrganizerImportUsage(auth, {
    eventId: event.id,
    editionId: edition.id,
    exempt,
    urlCount: (request.url ? 1 : 0) + additionalUrls.length,
    documentCount: request.documents.length,
  });
  if (usage.status === "unavailable") {
    await deleteTemporaryDocuments(auth, request.documents);
    return jsonError("L'import assisté est momentanément indisponible. Réessaie dans quelques minutes.", 503);
  }
  if (usage.status === "exhausted") {
    await deleteTemporaryDocuments(auth, request.documents);
    return workflowResponse({
      message: `Tu as utilisé tes ${usage.quota.limit} analyses des dernières 24 heures. La prochaine sera disponible quand la plus ancienne aura plus de 24 heures.`,
      quota: usage.quota,
    }, 429);
  }

  let extraction: ExtractionOutcome | null = null;
  // Set once the sources have been sent to the model: from then on the analysis has a cost.
  let readingStarted = false;
  const readingAbort = new AbortController();
  const readingTimeout = setTimeout(() => readingAbort.abort(), EXTRACTION_TIMEOUT_MS);
  const abortReading = () => readingAbort.abort();
  requestSignal.addEventListener("abort", abortReading, { once: true });
  try {
    const documents = await loadTemporaryDocuments(auth, request.documents);
    let analysis = emptyAnalysis();
    let websiteWarning: string | null = null;
    try {
      analysis = await fetchWebsite({ url: request.url, additionalUrls });
    } catch (error) {
      if (documents.length === 0) throw error;
      console.error("Unable to fetch organizer website; using documents only", error);
      websiteWarning = "Le site n'a pas pu être lu ; l'analyse porte sur les documents fournis.";
    }

    const editionRaces = editionRacesOf(event, edition);
    const existingRaces = editionRaces.map((race) => ({
      id: race.id,
      name: race.name,
      seriesName: race.series_name,
      raceDate: race.race_date ?? null,
      distanceKm: race.distance_km,
    }));

    const prepared = prepareExtractionSources(buildExtractionSources(analysis.sourceDocuments, documents));
    readingStarted = prepared.sources.length > 0 && !requestSignal.aborted;
    extraction = readingStarted
      ? await extractOrganizerImportFacts({
          sources: prepared.sources,
          eventName: event.name,
          editionYear: edition.edition_year,
          existingFormats: existingRaces.map((race) => race.name),
          signal: readingAbort.signal,
        })
      : null;
    // The organizer closed the dialog while the sources were being read: nothing is kept.
    if (requestSignal.aborted) throw new OrganizerWebsiteImportError("INVALID_DATA", "Analyse annulée.");
    const reading = extraction?.status === "ok" ? extraction.extraction : null;

    const aiCandidates = reading ? buildExtractionCandidates(reading, prepared.sources, existingRaces) : [];
    const scraperCandidates = buildScraperCandidates(analysis.preview, existingRaces, { structuredOnly: aiCandidates.length > 0 });
    const candidates = mergeFormatCandidates(aiCandidates, scraperCandidates);
    const fromReading = reading
      ? buildExtractionEventClaims(reading, prepared.sources)
      : { eventClaims: [], sharedFormatClaims: [] };
    const readFields = new Set(fromReading.eventClaims.map((claim) => claim.field));
    // The scraper guesses the event name and place from page titles: once the reading gives a
    // value for a field, that guess would only add a false disagreement to the review.
    const scraperEventClaims = buildSourceClaims({ preview: analysis.preview })
      .filter((claim) => claim.scope.kind === "event" && SCRAPER_EVENT_FIELDS.has(claim.field) && !readFields.has(claim.field));

    if (candidates.length === 0 && fromReading.eventClaims.length === 0) {
      const reason = extraction && extraction.status !== "ok"
        ? extraction.message
        : "Aucun format ni information exploitable n'a été trouvé dans ces sources. Ajoute la page des parcours ou le règlement.";
      await Promise.all([
        finishOrganizerImportUsage(auth, usage.usageId, {
          // The model read the sources and found nothing to keep: the reading was paid for, it counts.
          status: reading ? "completed" : "failed",
          failureReason: reason,
          formatsDetected: 0,
          inputTokens: extraction?.usage?.inputTokens,
          outputTokens: extraction?.usage?.outputTokens,
          model: extraction?.usage?.model,
        }),
        deleteTemporaryDocuments(auth, request.documents),
      ]);
      return jsonError(reason, 422);
    }

    const sourceManifest = organizerImportSourceManifestSchema.parse({
      url: request.url,
      additionalUrls,
      documents: request.documents,
      usageId: usage.usageId,
    });
    const discoverySnapshot = workflowDiscoverySnapshotSchema.parse({
      version: 3,
      eventId: event.id,
      editionId: edition.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      candidates,
      eventClaims: [...fromReading.eventClaims, ...scraperEventClaims].slice(0, 120),
      sharedFormatClaims: fromReading.sharedFormatClaims,
    });
    const session = await createOrganizerImportSession(auth, {
      eventId: event.id,
      editionId: edition.id,
      sourceManifest,
      discoverySnapshot,
    });
    if (!session) throw new Error("Unable to create the import session.");

    // Only an analysis the model actually read counts against the allowance: when the reading
    // failed, or was not needed (a provider page), the organizer keeps the slot.
    await finishOrganizerImportUsage(auth, usage.usageId, {
      status: reading ? "completed" : "unassisted",
      failureReason: extraction && extraction.status !== "ok" ? extraction.message : null,
      inputTokens: extraction?.usage?.inputTokens,
      outputTokens: extraction?.usage?.outputTokens,
      model: extraction?.usage?.model,
      formatsDetected: candidates.length,
    });

    return workflowResponse({
      workflow: {
        sessionId: session.id,
        step: "formats",
        expiresAt: session.expires_at,
        candidates,
        sourceAudit: reading ? buildSourceAudit(reading, prepared.sources) : [],
        discoverySnapshot,
        discoverySignature: signWorkflowSnapshot("discovery", discoverySnapshot, auth.serviceConfig.supabaseServiceRoleKey),
        assisted: Boolean(reading),
        warnings: [
          ...(websiteWarning ? [websiteWarning] : []),
          ...prepared.warnings,
          ...(extraction && extraction.status !== "ok" ? [`${extraction.message} Seules les données lues directement sur le site sont proposées.`] : []),
          ...(extraction?.warnings ?? []),
          ...candidates.flatMap((candidate) =>
            candidate.edition.year && candidate.edition.year !== String(edition.edition_year)
              ? [`${candidate.proposedName} semble appartenir à l'édition ${candidate.edition.year}, pas à ${edition.edition_year}.`]
              : []
          ),
          ...documents.flatMap((document) => document.message ? [`${document.fileName} : ${document.message}`] : []),
        ],
      },
      quota: reading || exempt
        ? usage.quota
        : { ...usage.quota, used: Math.max(0, usage.quota.used - 1), remaining: Math.min(usage.quota.limit, usage.quota.remaining + 1) },
    });
  } catch (error) {
    // A reading interrupted by the organizer was sent to the model all the same: it counts, so
    // closing the dialog cannot be used to read sources for free. Our own failures do not.
    const cancelledDuringReading = readingStarted && requestSignal.aborted;
    await Promise.all([
      finishOrganizerImportUsage(auth, usage.usageId, {
        status: cancelledDuringReading ? "completed" : "failed",
        failureReason: cancelledDuringReading ? "cancelled by the organizer during the reading" : error instanceof Error ? error.message : "unknown",
        inputTokens: extraction?.usage?.inputTokens,
        outputTokens: extraction?.usage?.outputTokens,
        model: extraction?.usage?.model,
      }),
      deleteTemporaryDocuments(auth, request.documents),
    ]);
    throw error;
  } finally {
    clearTimeout(readingTimeout);
    requestSignal.removeEventListener("abort", abortReading);
  }
};

const handleOrganizerImportWorkflow = async (
  auth: OrganizerAuth,
  event: EventContext,
  request: WorkflowRequest,
  requestSignal: AbortSignal
) => {
  try {
    if (request.action === "quota") {
      const quota = await getOrganizerImportQuota(auth, isAdminUser(auth.user));
      return quota ? workflowResponse({ quota }) : jsonError("Impossible de lire le quota d'import.", 503);
    }
    if (request.action === "discover-formats") return await handleDiscovery(auth, event, request, requestSignal);

    const session = await loadOrganizerImportSession(auth, request.sessionId, event.id);
    if (!session) return jsonError("La session d'import est introuvable ou expirée.", 409);

    if (request.action === "cancel") {
      return workflowResponse({ cancelled: await discardOrganizerImportSession(auth, session) });
    }

    if (request.action === "confirm-formats") {
      if (session.status !== "discovered") return jsonError("Les formats ont déjà été confirmés.", 409);
      const parsedSnapshot = workflowDiscoverySnapshotSchema.safeParse(request.discoverySnapshot);
      if (!parsedSnapshot.success) return jsonError("Le relevé des formats est invalide.", 409);
      const snapshot = parsedSnapshot.data;
      if (
        snapshot.eventId !== event.id ||
        snapshot.editionId !== session.edition_id ||
        Date.parse(snapshot.expiresAt) <= Date.now() ||
        serializeWorkflowValue(snapshot) !== serializeWorkflowValue(workflowDiscoverySnapshotSchema.parse(session.discovery_snapshot)) ||
        !verifyWorkflowSnapshot("discovery", snapshot, request.discoverySignature, auth.serviceConfig.supabaseServiceRoleKey)
      ) {
        return jsonError("Le relevé des formats a expiré ou a été modifié.", 409);
      }

      const knownCandidateKeys = new Set(snapshot.candidates.map((candidate) => candidate.candidateKey));
      const submittedKeys = request.confirmedFormats.flatMap((format) => format.candidateKeys);
      if (submittedKeys.some((key) => !knownCandidateKeys.has(key))) {
        return jsonError("Un format confirmé ne fait pas partie du relevé.", 409);
      }
      if (new Set(submittedKeys).size !== submittedKeys.length) {
        return jsonError("Un format détecté ne peut être traité qu'une fois.", 400);
      }
      if (snapshot.candidates.some((candidate) => !submittedKeys.includes(candidate.candidateKey))) {
        return jsonError("Confirme ou ignore chaque format détecté.", 400);
      }
      const actionable = request.confirmedFormats.filter((format) => format.mode !== "ignore");
      if (actionable.length === 0) return jsonError("Conserve au moins un format.", 400);
      if (request.confirmedFormats.some((format) => format.mode === "ignore" && format.candidateKeys.length === 0)) {
        return jsonError("Un ajout manuel ne peut pas être ignoré.", 400);
      }
      if (actionable.some((format) => format.mode === "bind-existing" ? !format.targetRaceId : Boolean(format.targetRaceId))) {
        return jsonError("La cible d'un format est incohérente.", 400);
      }
      const edition = (event.race_event_editions ?? []).find((candidate) => candidate.id === session.edition_id);
      if (!edition) return jsonError("L'édition de cette session n'existe plus.", 409);
      const editionRaceIds = new Set(editionRacesOf(event, edition).map((race) => race.id));
      const bindingTargets = actionable.flatMap((format) => format.targetRaceId ? [format.targetRaceId] : []);
      if (bindingTargets.some((raceId) => !editionRaceIds.has(raceId)) || new Set(bindingTargets).size !== bindingTargets.length) {
        return jsonError("Chaque rattachement doit viser un format unique de cette édition.", 409);
      }

      const rpcFormats = actionable.map((format) => ({
        formatKey: format.candidateKeys[0] ?? `manual:${randomUUID()}`,
        candidateKeys: format.candidateKeys,
        mode: format.mode,
        ...(format.mode === "bind-existing" ? { raceId: format.targetRaceId } : {}),
        name: format.name,
      }));
      const confirmed = await invokeOrganizerImportRpc(
        auth,
        "confirm_organizer_import_formats",
        { p_session_id: session.id, p_formats: rpcFormats },
        confirmFormatsRpcResponseSchema
      );
      const candidateKeysByFormatKey = new Map(rpcFormats.map((format, index) => [format.formatKey, actionable[index].candidateKeys]));
      const confirmedFormats = confirmed.formats.map((format) => workflowConfirmedSessionFormatSchema.parse({
        ...format,
        candidateKeys: candidateKeysByFormatKey.get(format.formatKey) ?? [],
      }));
      return workflowResponse({ workflow: { sessionId: session.id, step: "fields", confirmedFormats } });
    }

    const confirmedFormats = z.array(workflowConfirmedSessionFormatSchema).parse(session.confirmed_formats);
    const eventRaceById = new Map((event.races ?? []).map((race) => [race.id, race]));

    if (request.action === "analyze-fields") {
      if (session.status !== "formats_confirmed" && session.status !== "fields_analyzed") {
        return jsonError("Confirme d'abord les formats.", 409);
      }
      const discovery = workflowDiscoverySnapshotSchema.parse(session.discovery_snapshot);
      const edition = (event.race_event_editions ?? []).find((candidate) => candidate.id === session.edition_id) ?? null;
      const candidateByKey = new Map(discovery.candidates.map((candidate) => [candidate.candidateKey, candidate]));

      // What was read, re-scoped from "format as found in the sources" to the confirmed race.
      const formatClaims = confirmedFormats.flatMap((format) => {
        const scope = { kind: "format" as const, scopeKey: format.raceId };
        const own = format.candidateKeys
          .flatMap((key) => candidateByKey.get(key)?.claims ?? [])
          .map((claim) => createSourceClaim({ ...claim, scope }));
        const hasOwnRunnerInfo = own.some((claim) => claim.field === "runnerInfo");
        const shared = hasOwnRunnerInfo ? [] : discovery.sharedFormatClaims.map((claim) => createSourceClaim({ ...claim, scope }));
        return [...own, ...shared];
      });

      const currentFormats = confirmedFormats.flatMap((format) => {
        const race = eventRaceById.get(format.raceId);
        return race
          ? [{ formatKey: format.raceId, raceId: race.id, name: race.name, seriesName: race.series_name, values: currentRaceValues(race, parseOrganizerRaceDetails(race.organizer_details)) }]
          : [];
      });
      const previousFormats = confirmedFormats.flatMap((format) => {
        const currentRace = eventRaceById.get(format.raceId);
        if (!currentRace) return [];
        const previous = (event.races ?? [])
          .filter((race) => race.edition_group_id === currentRace.edition_group_id && race.id !== currentRace.id)
          .filter((race) => !edition || !race.race_date || race.race_date < edition.start_date)
          .sort((left, right) => (right.race_date ?? "").localeCompare(left.race_date ?? ""))[0];
        if (!previous) return [];
        // Only the figures of a past edition are worth showing as context; its blocks are not.
        const { name, distanceKm, elevationGainM, elevationLossM, startTime, finishCutoffTime } = currentRaceValues(previous, parseOrganizerRaceDetails(previous.organizer_details));
        return [{
          formatKey: format.raceId,
          raceId: previous.id,
          name: previous.name,
          seriesName: previous.series_name,
          values: { name, distanceKm, elevationGainM, elevationLossM, startTime, finishCutoffTime },
        }];
      });

      const claims = buildSourceClaims({
        currentData: {
          event: currentEventValues(event, parseOrganizerEventDetails(event.organizer_details)),
          formats: currentFormats,
        },
        previousEditionData: previousFormats.length > 0
          ? { edition: edition ? String(edition.edition_year - 1) : null, formats: previousFormats }
          : null,
        additionalClaims: [...discovery.eventClaims, ...formatClaims],
      });
      const recommended = await applyConflictRecommendations(groupClaimsIntoFieldResolutions(claims));
      const eventReport = buildWorkflowFieldReport("event", null, event.name, ORGANIZER_IMPORT_EVENT_FIELDS, recommended.resolutions);
      const formatReports = confirmedFormats.map((format) =>
        buildWorkflowFieldReport("format", format.raceId, format.name, ORGANIZER_IMPORT_FORMAT_FIELDS, recommended.resolutions)
      );
      const fieldSnapshot = workflowFieldSnapshotSchema.parse({
        version: 3,
        eventId: event.id,
        editionId: session.edition_id,
        sessionId: session.id,
        expiresAt: new Date(session.expires_at).toISOString(),
        eventReport,
        formatReports,
      });
      const updated = await updateOrganizerImportSession(auth, session, { status: "fields_analyzed", field_snapshot: fieldSnapshot });
      if (!updated) return jsonError("Impossible d'enregistrer le rapport d'analyse.", 502);
      return workflowResponse({
        workflow: {
          sessionId: session.id,
          step: "review",
          confirmedFormats,
          eventReport,
          formatReports,
          fieldSnapshot,
          fieldSignature: signWorkflowSnapshot("fields", fieldSnapshot, auth.serviceConfig.supabaseServiceRoleKey),
          warnings: recommended.warnings,
        },
      });
    }

    if (session.status !== "fields_analyzed") return jsonError("Analyse d'abord les champs.", 409);
    const parsedSnapshot = workflowFieldSnapshotSchema.safeParse(request.fieldSnapshot);
    if (!parsedSnapshot.success) return jsonError("Le rapport signé est invalide.", 409);
    const fieldSnapshot = parsedSnapshot.data;
    if (
      fieldSnapshot.eventId !== event.id ||
      fieldSnapshot.editionId !== session.edition_id ||
      fieldSnapshot.sessionId !== session.id ||
      Date.parse(fieldSnapshot.expiresAt) <= Date.now() ||
      serializeWorkflowValue(fieldSnapshot) !== serializeWorkflowValue(workflowFieldSnapshotSchema.parse(session.field_snapshot)) ||
      !verifyWorkflowSnapshot("fields", fieldSnapshot, request.fieldSignature, auth.serviceConfig.supabaseServiceRoleKey)
    ) {
      return jsonError("Le rapport signé a expiré ou a été modifié.", 409);
    }

    const reportByKey = new Map<string, z.infer<typeof workflowPublicResolutionSchema>>();
    for (const report of [fieldSnapshot.eventReport, ...fieldSnapshot.formatReports]) {
      for (const resolution of report.resolutions) {
        reportByKey.set(`${report.scope}:${report.raceId ?? "event"}:${resolution.field}`, resolution);
      }
    }
    const selectionKeys = request.selections.map((selection) => `${selection.scope}:${selection.raceId ?? "event"}:${selection.field}`);
    if (new Set(selectionKeys).size !== selectionKeys.length) {
      return jsonError("Un champ ne peut recevoir qu'une seule décision.", 400);
    }
    // Values are read back from the signed report, never from the request body.
    const validatedSelections = request.selections.map((selection, index) => {
      const resolution = reportByKey.get(selectionKeys[index]);
      if (!resolution) throw new OrganizerWebsiteImportError("INVALID_DATA", "Une décision ne correspond pas au rapport signé.");
      if (selection.decision === "claim") {
        const claim = resolution.claims.find((candidate) => candidate.id === selection.claimId);
        if (!claim) throw new OrganizerWebsiteImportError("INVALID_DATA", "La source choisie n'est pas applicable à ce champ.");
        return { selection, value: claim.value };
      }
      if (selection.claimId) throw new OrganizerWebsiteImportError("INVALID_DATA", "Une décision sans source ne doit pas fournir de claimId.");
      if (selection.decision === "missing" && resolution.currentValue !== null) {
        throw new OrganizerWebsiteImportError("INVALID_DATA", "Un champ déjà renseigné doit être conservé ou remplacé.");
      }
      return { selection, value: null };
    });
    const acceptedFor = (scope: "event" | "format", raceId: string | null): SelectedValue[] => validatedSelections
      .filter(({ selection }) => selection.decision === "claim" && selection.scope === scope && (scope === "event" || selection.raceId === raceId))
      .map(({ selection, value }) => ({ field: selection.field, value }));

    const eventResult = applyEventSelections(parseOrganizerEventDetails(event.organizer_details), acceptedFor("event", null));
    const eventPatch: Record<string, unknown> = {
      ...eventResult.patch,
      ...(eventResult.details ? { organizerDetails: eventResult.details } : {}),
    };

    const racePatches: Array<{ raceId: string; fields: Record<string, unknown>; missingRequiredFields: string[] }> = [];
    const uploadedGpxPaths: string[] = [];
    const wantsGpx = validatedSelections.some(({ selection, value }) =>
      selection.scope === "format" && selection.field === "gpx" && selection.decision === "claim" && value === true
    );
    // The GPX file itself is not kept in the session: it is fetched again, only when one is applied.
    const refreshed = wantsGpx
      ? await fetchWebsite({ url: session.source_manifest.url, additionalUrls: session.source_manifest.additionalUrls })
      : null;
    const discovery = wantsGpx ? workflowDiscoverySnapshotSchema.parse(session.discovery_snapshot) : null;

    for (const format of confirmedFormats) {
      const race = eventRaceById.get(format.raceId);
      if (!race) throw new OrganizerWebsiteImportError("INVALID_DATA", "Un brouillon confirmé est introuvable.");
      const missingRequiredFields = new Set(race.missing_required_fields);
      for (const { selection } of validatedSelections.filter(({ selection: entry }) => entry.scope === "format" && entry.raceId === race.id)) {
        const label = selection.field === "raceDate" ? "race_date" : selection.field === "distanceKm" ? "distance_km" : selection.field === "locationText" ? "location" : null;
        if (!label) continue;
        if (selection.decision === "missing") missingRequiredFields.add(label);
        if (selection.decision === "claim") missingRequiredFields.delete(label);
      }
      const accepted = acceptedFor("format", race.id);
      const raceResult = applyRaceSelections(parseOrganizerRaceDetails(race.organizer_details), accepted);
      const fields = raceResult.fields;
      if (raceResult.details) fields.organizerDetails = raceResult.details;

      if (accepted.some((entry) => entry.field === "gpx" && entry.value === true) && !race.gpx_storage_path && refreshed && discovery) {
        const previewKeys = format.candidateKeys.flatMap((candidateKey) =>
          discovery.candidates.find((candidate) => candidate.candidateKey === candidateKey)?.detectionKeys ?? []
        );
        const previewRace = refreshed.preview.races.find((candidate) => previewKeys.includes(candidate.key));
        if (!previewRace?.gpxContent) {
          throw new OrganizerWebsiteImportError("INVALID_DATA", "La trace GPX sélectionnée n'est plus disponible.");
        }
        const storagePath = await uploadRaceGpx(auth.serviceConfig, event.id, race.id, previewRace);
        if (storagePath) {
          uploadedGpxPaths.push(storagePath);
          fields.gpxPath = storagePath;
          fields.gpxHash = `website-import:${race.id}`;
          fields.gpxStoragePath = storagePath;
          fields.gpxSha256 = null;
        }
      }
      // The RPC validates only the date/distance labels; the database completeness trigger
      // derives the location/source labels from the stored values.
      racePatches.push({
        raceId: race.id,
        fields,
        missingRequiredFields: [...missingRequiredFields].filter((field) => field === "race_date" || field === "distance_km"),
      });
    }

    let applied: z.infer<typeof applyFieldsRpcResponseSchema>;
    try {
      applied = await invokeOrganizerImportRpc(
        auth,
        "apply_organizer_import_field_patches",
        { p_session_id: session.id, p_event_patch: eventPatch, p_race_patches: racePatches },
        applyFieldsRpcResponseSchema
      );
    } catch (error) {
      await Promise.all(uploadedGpxPaths.map((path) =>
        fetch(`${auth.serviceConfig.supabaseUrl}/storage/v1/object/race-gpx/${path}`, {
          method: "DELETE",
          headers: serviceHeaders(auth.serviceConfig, ""),
          cache: "no-store",
        }).catch(() => null)
      ));
      throw error;
    }
    if (session.source_manifest.usageId) await markOrganizerImportUsageApplied(auth, session.source_manifest.usageId);
    await deleteOrganizerImportSession(auth, session);
    return workflowResponse({
      applied: {
        eventUpdated: Object.keys(eventPatch).length > 0,
        formatsUpdated: applied.formatsUpdated,
        draftsRemaining: applied.draftsRemaining,
        formatsCompleted: applied.formatsCompleted,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error(
        "Invalid organizer import workflow data",
        error.issues.slice(0, 10).map((issue) => ({ code: issue.code, path: issue.path.join("."), message: issue.message }))
      );
      return jsonError("Une information relevée n'a pas pu être enregistrée. Relance l'analyse, ou retire le document concerné.", 400);
    }
    if (error instanceof Error && (error instanceof OrganizerWebsiteImportError || error.name === "UnsafeUrlError")) {
      return jsonError(error.message, error.name === "UnsafeUrlError" ? 400 : failureStatus(error));
    }
    console.error("Unexpected organizer import workflow error", error);
    return jsonError("Impossible de poursuivre l'import.", 500);
  }
};

async function postRoute(request: NextRequest, context: { params: { id?: string } }) {
  const parsedParams = uuidParamSchema.safeParse(context.params);
  if (!parsedParams.success) return jsonError("Événement inconnu.", 400);

  const auth = await requireOrganizerAuth(request);
  if ("error" in auth) return auth.error;

  const rawBody = await request.json().catch(() => null) as { action?: unknown } | null;
  const parsedLegacyConversion = rawBody?.action === "convert-legacy-block" ? legacyConversionRequestSchema.safeParse(rawBody) : null;
  if (parsedLegacyConversion && !parsedLegacyConversion.success) return jsonError("Ce texte ne peut pas être converti tel quel (12 000 caractères au plus).", 400);
  const parsedWorkflow = parsedLegacyConversion ? null : workflowRequestSchema.safeParse(rawBody);
  if (parsedWorkflow && !parsedWorkflow.success) {
    return jsonError("Cette demande d'import n'est pas valide. Vérifie les adresses (http ou https) et les documents, puis relance.", 400);
  }

  // Reading the allowance is free and happens each time the dialog opens: it is not rate limited.
  if (!(parsedWorkflow?.success && parsedWorkflow.data.action === "quota")) {
    const rateLimit = await checkRateLimitAsync(`organizer-website-import:${auth.user.id}:${parsedParams.data.id}`, 6, 60_000);
    if (!rateLimit.allowed) {
      return withSecurityHeaders(
        NextResponse.json(
          { message: "Trop de demandes. Réessaie dans une minute." },
          { status: 429, headers: { "Retry-After": Math.ceil((rateLimit.retryAfter ?? 0) / 1000).toString() } }
        )
      );
    }
  }

  const event = await loadEventContext(auth.serviceConfig, parsedParams.data.id);
  if (!event) return jsonError("Impossible de charger l'événement. Réessaie dans un instant.", 502);

  // Every action, reading included, is reserved to the organizers of this event (and admins).
  const membership = await requireEventOrganizer(auth.serviceConfig, auth.user, event.id);
  if (membership !== true) return membership.error;

  if (parsedLegacyConversion?.success) {
    const editionBelongsToEvent = (event.race_event_editions ?? []).some((edition) => edition.id === parsedLegacyConversion.data.editionId);
    if (!editionBelongsToEvent) return jsonError("Cette édition n'appartient pas à l'événement.", 403);
    try {
      const proposal = await convertOrganizerLegacyBlock(parsedLegacyConversion.data);
      return withSecurityHeaders(NextResponse.json({ proposal }));
    } catch (error) {
      console.error("Organizer legacy block conversion failed", {
        eventId: event.id,
        block: parsedLegacyConversion.data.block,
        error: error instanceof Error ? error.message : error,
      });
      return jsonError(error instanceof OrganizerLegacyConversionError ? error.message : "La conversion assistée a échoué.", 422);
    }
  }

  if (!parsedWorkflow?.success) return jsonError("Cette demande d'import n'est pas valide.", 400);
  return handleOrganizerImportWorkflow(auth, event, parsedWorkflow.data, request.signal);
}

export const POST = withAdminAudit(postRoute, {
  action: "catalog.event-import",
  targetType: "event",
  targetId: (c) => c.params.id,
  skip: (c) => auditBody(c).action !== "apply-fields",
  summary: (c) => `Données de l’événement ${shortAuditId(c.params.id)} importées depuis le site de l’organisateur`,
  after: (c) => pickAuditFields(c.body, ["action", "sessionId"]),
});
