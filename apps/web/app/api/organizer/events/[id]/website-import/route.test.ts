import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildOrganizerImportBlockValue } from "../../../../../../lib/organizer-import-blocks";
import type { GroundedExtraction } from "../../../../../../lib/organizer-import-extraction";
import { POST } from "./route";

const eventId = "11111111-1111-1111-1111-111111111111";
const editionId = "55555555-5555-5555-5555-555555555555";
const raceId = "44444444-4444-4444-4444-444444444444";
const sessionId = "66666666-6666-6666-6666-666666666666";
const usageId = "77777777-7777-7777-7777-777777777777";

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  isOrganizer: true,
  analysis: vi.fn(),
  extract: vi.fn(),
  convertLegacy: vi.fn(),
}));

const json = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });

const call = async (body: Record<string, unknown>) => {
  const response = await POST(
    new NextRequest(`http://localhost/api/organizer/events/${eventId}/website-import`, {
      method: "POST",
      headers: { authorization: "Bearer user-token", "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: { id: eventId } }
  );
  return { status: response.status, body: await response.json() as Record<string, any> };
};

const ref = { sourceIndex: 0, page: null, quote: "Le 42 km, 2400 m D+", verified: true };

const reading = (): GroundedExtraction => ({
  sources: [{ sourceIndex: 0, role: "event_overview", editionYear: 2027 }],
  formats: [{ index: 0, name: "Le 42", aliases: ["42K"], matchesExisting: null, ref }],
  facts: [
    { scope: "format", formatIndex: 0, field: "distanceKm", value: 42, ref },
    { scope: "format", formatIndex: 0, field: "elevationGainM", value: 2400, ref },
    {
      scope: "event",
      formatIndex: null,
      field: "parkings",
      value: buildOrganizerImportBlockValue("parkings", { items: [{ name: "Parking du stade", address: "Rue du stade", capacity: 200, paid: false, note: null }] })!,
      ref: { sourceIndex: 0, page: null, quote: "Parking du stade, 200 places gratuites", verified: true },
    },
  ],
  droppedFacts: 0,
});

/** In-memory stand-in for Supabase REST, RPC and Storage, driven by the route's own requests. */
const backend = () => {
  const state = {
    session: null as Record<string, any> | null,
    race: null as Record<string, any> | null,
    claim: { allowed: true, usageId, used: 1, limit: 3, resetsAt: "2027-01-02T10:00:00+00:00" } as Record<string, unknown> | null,
    usagePatches: [] as Array<Record<string, any>>,
    applyBody: null as Record<string, any> | null,
    raceDeletes: [] as string[],
    sessionDeleted: false,
    claimCalls: 0,
  };
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (url.includes("/rest/v1/race_events?")) {
      return json([{
        id: eventId,
        name: "Grand Trail",
        location: "Chamonix",
        race_date: "2027-08-20",
        organizer_details: {},
        race_event_editions: [{ id: editionId, edition_year: 2027, start_date: "2027-08-20", end_date: "2027-08-21", is_current: true }],
        races: state.race ? [state.race] : [],
      }]);
    }
    if (url.endsWith("/rpc/claim_organizer_import_usage")) {
      state.claimCalls += 1;
      return state.claim ? json(state.claim) : json({ message: "boom" }, 500);
    }
    if (url.endsWith("/rpc/organizer_import_quota_status")) return json({ used: 2, limit: 3, resetsAt: "2027-01-02T10:00:00+00:00" });
    if (url.includes("/rest/v1/organizer_import_usage?")) {
      state.usagePatches.push(body);
      return json([]);
    }
    if (url.endsWith("/rest/v1/organizer_import_sessions") && method === "POST") {
      state.session = { id: sessionId, confirmed_formats: [], field_snapshot: null, ...body };
      return json([state.session]);
    }
    if (url.includes("/rest/v1/organizer_import_sessions?")) {
      if (method === "DELETE") {
        state.sessionDeleted = true;
        return json([]);
      }
      if (method === "PATCH") state.session = { ...state.session, ...body };
      return json(state.session ? [state.session] : []);
    }
    if (url.endsWith("/rpc/confirm_organizer_import_formats")) {
      const format = body.p_formats[0];
      state.race = {
        id: raceId,
        edition_id: editionId,
        edition_group_id: raceId,
        series_name: format.name,
        name: format.name,
        race_date: "2027-08-20",
        distance_km: 0,
        elevation_gain_m: 0,
        elevation_loss_m: 0,
        external_site_url: null,
        location_text: null,
        thumbnail_url: null,
        gpx_storage_path: null,
        organizer_details: null,
        is_live: false,
        data_status: "draft",
        missing_required_fields: ["distance_km"],
        race_aid_stations: [],
      };
      const confirmed = { formatKey: format.formatKey, raceId, name: format.name, mode: "create", dataStatus: "draft", missingRequiredFields: ["distance_km"] };
      state.session = { ...state.session, status: "formats_confirmed", confirmed_formats: [{ ...confirmed, candidateKeys: format.candidateKeys }] };
      return json({ sessionId, formats: [confirmed], createdCount: 1, boundExistingCount: 0 });
    }
    if (url.endsWith("/rpc/apply_organizer_import_field_patches")) {
      state.applyBody = body;
      return json({ sessionId, formatsUpdated: 1, draftsRemaining: 0, formatsCompleted: 1 });
    }
    if (url.includes("/rest/v1/races?") && method === "DELETE") {
      state.raceDeletes.push(decodeURIComponent(url));
      return json([]);
    }
    throw new Error(`Unexpected fetch: ${method} ${url}`);
  });
  return state;
};

const discover = () => call({ action: "discover-formats", editionId, url: "https://grand-trail.example/", additionalUrls: [], documents: [] });

/** Runs discovery, confirmation and analysis, and returns the signed review. */
const reachReview = async () => {
  const discovered = await discover();
  const confirmed = await call({
    action: "confirm-formats",
    sessionId,
    discoverySnapshot: discovered.body.workflow.discoverySnapshot,
    discoverySignature: discovered.body.workflow.discoverySignature,
    confirmedFormats: [{ candidateKeys: [discovered.body.workflow.candidates[0].candidateKey], mode: "create", name: "Le 42" }],
  });
  expect(confirmed.status).toBe(200);
  const review = await call({ action: "analyze-fields", sessionId });
  expect(review.status).toBe(200);
  return review.body.workflow;
};

const selectionFor = (report: Record<string, any>, field: string) => {
  const resolution = report.resolutions.find((entry: Record<string, any>) => entry.field === field);
  return { scope: report.scope, raceId: report.raceId, field, decision: "claim", claimId: resolution.claims[0].id };
};

describe("/api/organizer/events/[id]/website-import", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    mocks.isAdmin = false;
    mocks.isOrganizer = true;
    mocks.analysis.mockReset().mockResolvedValue({
      preview: {
        source: { provider: "generic", url: "https://grand-trail.example/", label: "Site detecte" },
        event: {
          name: "Grand Trail",
          location: "Chamonix",
          raceDate: "2027-08-20",
          officialWebsiteUrl: "https://grand-trail.example/",
          thumbnailUrl: null,
          logistics: { mandatoryEquipment: [], shuttles: null, startAddress: null, officialParkings: null },
        },
        races: [],
        missingFields: [],
        warnings: [],
        canApply: false,
      },
      sourceDocuments: [{ url: "https://grand-trail.example/", title: "Grand Trail", text: "Le 42 km, 2400 m D+. Parking du stade, 200 places gratuites.", isPrimary: true, discovery: "primary" }],
    });
    mocks.extract.mockReset().mockResolvedValue({
      status: "ok",
      extraction: reading(),
      usage: { inputTokens: 21_000, outputTokens: 1_800, model: "claude-opus-5-5" },
      warnings: [],
    });
    mocks.convertLegacy.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses a user who does not organize the event before spending anything", async () => {
    const state = backend();
    mocks.isOrganizer = false;

    const response = await discover();

    expect(response.status).toBe(403);
    expect(state.claimCalls).toBe(0);
    expect(mocks.analysis).not.toHaveBeenCalled();
  });

  it("lets a non-admin organizer run an analysis and records what it cost", async () => {
    const state = backend();

    const response = await discover();

    expect(response.status).toBe(200);
    expect(response.body.workflow).toMatchObject({ step: "formats", assisted: true });
    expect(response.body.workflow.candidates).toHaveLength(1);
    expect(response.body.workflow.candidates[0]).toMatchObject({ proposedName: "Le 42", names: ["Le 42", "42K"] });
    expect(response.body.quota).toMatchObject({ limit: 3, used: 1, remaining: 2, exempt: false });
    expect(state.usagePatches).toEqual([
      expect.objectContaining({ status: "completed", input_tokens: 21_000, output_tokens: 1_800, model: "claude-opus-5-5", formats_detected: 1 }),
    ]);
    expect(state.session?.source_manifest).toMatchObject({ usageId });
  });

  it("stops at the daily allowance without fetching the site or calling the model", async () => {
    const state = backend();
    state.claim = { allowed: false, usageId: null, used: 3, limit: 3, resetsAt: "2027-01-02T10:00:00+00:00" };

    const response = await discover();

    expect(response.status).toBe(429);
    expect(response.body.quota).toMatchObject({ used: 3, remaining: 0, resetsAt: "2027-01-02T10:00:00+00:00" });
    expect(mocks.analysis).not.toHaveBeenCalled();
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it("does not run an analysis when the allowance cannot be checked", async () => {
    const state = backend();
    state.claim = null;

    const response = await discover();

    expect(response.status).toBe(503);
    expect(mocks.analysis).not.toHaveBeenCalled();
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it("counts a reading that found nothing: the model was paid to read the sources", async () => {
    const state = backend();
    mocks.extract.mockResolvedValue({ status: "ok", extraction: { sources: [], formats: [], facts: [], droppedFacts: 0 }, usage: { inputTokens: 900, outputTokens: 60, model: "claude-opus-5-5" }, warnings: [] });

    const response = await discover();

    expect(response.status).toBe(422);
    expect(state.usagePatches).toEqual([expect.objectContaining({ status: "completed", input_tokens: 900, formats_detected: 0 })]);
    expect(state.session).toBeNull();
  });

  it("gives the slot back when the reading itself failed and the site yields nothing", async () => {
    const state = backend();
    mocks.extract.mockResolvedValue({ status: "failed", message: "La lecture assistée est momentanément indisponible.", usage: null, warnings: [] });

    const response = await discover();

    expect(response.status).toBe(422);
    expect(response.body.message).toBe("La lecture assistée est momentanément indisponible.");
    expect(state.usagePatches).toEqual([expect.objectContaining({ status: "failed" })]);
  });

  it("only targets drafts that still have no GPX file when an import is abandoned", async () => {
    const state = backend();
    await reachReview();

    await call({ action: "cancel", sessionId });

    expect(state.raceDeletes[0]).toContain("gpx_storage_path=is.null");
    expect(state.raceDeletes[0]).not.toContain("gpx_hash");
  });

  it("reports the allowance without touching it", async () => {
    const state = backend();

    const response = await call({ action: "quota" });

    expect(response.status).toBe(200);
    expect(response.body.quota).toEqual({ limit: 3, used: 2, remaining: 1, resetsAt: "2027-01-02T10:00:00+00:00", exempt: false });
    expect(state.claimCalls).toBe(0);
  });

  it("shows only what the sources add, and applies the ticked values from the signed review", async () => {
    const state = backend();
    const review = await reachReview();

    // The draft was named "Le 42" at confirmation: the sources only confirm it, there is nothing to decide.
    expect(review.formatReports[0].unchanged).toContain("Nom");
    expect(review.formatReports[0].resolutions.map((entry: Record<string, any>) => entry.field)).toEqual(["distanceKm", "elevationGainM"]);
    const parkings = review.eventReport.resolutions.find((entry: Record<string, any>) => entry.field === "parkings");
    expect(parkings.claims[0]).toMatchObject({ verified: true, lines: ["Parking du stade · Rue du stade · 200 places · gratuit"] });
    expect(parkings.currentLines).toBeNull();

    const applied = await call({
      action: "apply-fields",
      sessionId,
      fieldSnapshot: review.fieldSnapshot,
      fieldSignature: review.fieldSignature,
      selections: [
        selectionFor(review.eventReport, "parkings"),
        selectionFor(review.formatReports[0], "distanceKm"),
        { scope: "format", raceId, field: "elevationGainM", decision: "keep" },
      ],
    });

    expect(applied.status).toBe(200);
    expect(applied.body.applied).toMatchObject({ eventUpdated: true, formatsCompleted: 1 });
    expect(state.applyBody?.p_event_patch.organizerDetails.access.parkings).toEqual([
      expect.objectContaining({ name: "Parking du stade", capacity: 200, paid: false, location: expect.objectContaining({ label: "Rue du stade" }) }),
    ]);
    expect(state.applyBody?.p_race_patches).toEqual([{ raceId, fields: { distanceKm: 42 }, missingRequiredFields: [] }]);
    expect(state.usagePatches.at(-1)).toHaveProperty("applied_at");
    expect(state.sessionDeleted).toBe(true);
    // An applied import keeps the formats it created.
    expect(state.raceDeletes).toEqual([]);
  });

  it("rejects a review whose values were changed after signature", async () => {
    const state = backend();
    const review = await reachReview();
    const tampered = structuredClone(review.fieldSnapshot);
    tampered.formatReports[0].resolutions[0].claims[0].value = 4_200;

    const response = await call({
      action: "apply-fields",
      sessionId,
      fieldSnapshot: tampered,
      fieldSignature: review.fieldSignature,
      selections: [selectionFor(review.formatReports[0], "distanceKm")],
    });

    expect(response.status).toBe(409);
    expect(state.applyBody).toBeNull();
  });

  it("refuses a value that is not one of the reviewed claims", async () => {
    const state = backend();
    const review = await reachReview();

    const response = await call({
      action: "apply-fields",
      sessionId,
      fieldSnapshot: review.fieldSnapshot,
      fieldSignature: review.fieldSignature,
      selections: [{ scope: "format", raceId, field: "distanceKm", decision: "claim", claimId: "claim:invented" }],
    });

    expect(response.status).toBe(422);
    expect(state.applyBody).toBeNull();
  });

  it("removes the drafts it created, by id and only while untouched, when the import is cancelled", async () => {
    const state = backend();
    await reachReview();

    const response = await call({ action: "cancel", sessionId });

    expect(response.body).toEqual({ cancelled: true });
    expect(state.raceDeletes).toHaveLength(1);
    expect(state.raceDeletes[0]).toContain(`id=in.(${raceId})`);
    expect(state.raceDeletes[0]).toContain("data_status=eq.draft");
    expect(state.raceDeletes[0]).toContain("distance_km=eq.0");
    expect(state.sessionDeleted).toBe(true);
  });

  it("keeps the scraper's formats when the assisted reading is unavailable", async () => {
    backend();
    mocks.extract.mockResolvedValue({ status: "failed", message: "La lecture assistée est momentanément indisponible.", usage: null, warnings: [] });
    const analysis = await mocks.analysis();
    mocks.analysis.mockResolvedValue({
      ...analysis,
      preview: {
        ...analysis.preview,
        races: [{
          key: "race:42k", name: "42K", seriesName: "42K", raceDate: "2027-08-20", locationText: "Chamonix", distanceKm: 42,
          elevationGainM: 2400, elevationLossM: null, externalSiteUrl: null, thumbnailUrl: null, aidStations: [],
          gpxContent: null, gpxStorageLabel: null, missingFields: [], hasReliableGpx: false,
        }],
      },
    });

    const response = await discover();

    expect(response.status).toBe(200);
    expect(response.body.workflow.assisted).toBe(false);
    expect(response.body.workflow.candidates.map((candidate: Record<string, any>) => candidate.proposedName)).toEqual(["42K"]);
    expect(response.body.workflow.warnings.join(" ")).toContain("Seules les données lues directement sur le site");
  });

  it("converts a legacy text block for any organizer of the event", async () => {
    backend();
    mocks.convertLegacy.mockResolvedValue({ checkpoints: ["start"], shortNote: null });

    const response = await call({ action: "convert-legacy-block", editionId, block: "equipment", text: "Contrôle au départ" });

    expect(response.status).toBe(200);
    expect(response.body.proposal).toEqual({ checkpoints: ["start"], shortNote: null });
  });
});

vi.mock("server-only", () => ({}));

vi.mock("../../../../../../lib/http", () => ({
  checkRateLimitAsync: () => Promise.resolve({ allowed: true, remaining: 5 }),
  withSecurityHeaders: (response: Response) => response,
}));

vi.mock("../../../../../../lib/supabase", () => ({
  isAdminUser: () => mocks.isAdmin,
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://supabase.example", supabaseServiceRoleKey: "service-key" }),
}));

vi.mock("../../../../../../lib/organizer", () => ({
  jsonError: (message: string, status: number) => Response.json({ message }, { status }),
  requireEventOrganizer: () =>
    Promise.resolve(mocks.isOrganizer ? true : { error: Response.json({ message: "Not authorized for this event." }, { status: 403 }) }),
  requireOrganizerAuth: () =>
    Promise.resolve({
      token: "user-token",
      user: { id: "00000000-0000-0000-0000-000000000001" },
      serviceConfig: { supabaseUrl: "https://supabase.example", supabaseServiceRoleKey: "service-key" },
    }),
  serviceHeaders: (_serviceConfig: unknown, contentType = "application/json") => ({
    apikey: "service-key",
    Authorization: "Bearer service-key",
    ...(contentType ? { "Content-Type": contentType } : {}),
  }),
  uuidParamSchema: {
    safeParse: (params: { id?: string }) =>
      typeof params.id === "string" ? { success: true, data: { id: params.id } } : { success: false },
  },
}));

vi.mock("../../../../../../lib/organizer-website-import", async () => {
  const original = await vi.importActual<typeof import("../../../../../../lib/organizer-website-import")>(
    "../../../../../../lib/organizer-website-import"
  );
  return { ...original, buildOrganizerWebsiteImportAnalysis: mocks.analysis };
});

vi.mock("../../../../../../lib/organizer-import-extraction", () => ({
  ORGANIZER_IMPORT_MODEL: "claude-opus-5-5",
  extractOrganizerImportFacts: mocks.extract,
  prepareExtractionSources: (sources: unknown[]) => ({ sources, warnings: [] }),
  recommendConflictResolutions: () => Promise.resolve({ decisions: [], usage: null, warning: null }),
}));

vi.mock("../../../../../../lib/organizer-legacy-conversion", async () => {
  const original = await vi.importActual<typeof import("../../../../../../lib/organizer-legacy-conversion")>("../../../../../../lib/organizer-legacy-conversion");
  return { ...original, convertOrganizerLegacyBlock: mocks.convertLegacy };
});

