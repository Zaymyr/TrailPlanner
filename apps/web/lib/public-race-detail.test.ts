import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buildPublicRaceRoutePreview, getPublicRaceDetail } from "./public-race-detail";
import { PUBLIC_RACES_REVALIDATE_SECONDS, type PublicRace } from "./public-races";

const baseRace: PublicRace = {
  id: "11111111-1111-4111-8111-111111111111",
  eventId: "22222222-2222-4222-8222-222222222222",
  editionId: "33333333-3333-4333-8333-333333333333",
  slug: "trail-public",
  name: "Trail public",
  eventName: "Festival public",
  date: "2026-09-12",
  location: "Annecy",
  locationCity: "Annecy",
  locationDepartment: "Haute-Savoie",
  locationRegion: "Auvergne-Rhône-Alpes",
  locationCountry: "France",
  searchTerms: ["Annecy", "Haute-Savoie", "Auvergne-Rhône-Alpes", "France"],
  distanceKm: 42,
  elevationGainM: 2100,
  raceThumbnailUrl: "https://images.example/race.png",
  eventThumbnailUrl: "https://images.example/event.png",
  thumbnailUrl: "https://images.example/race.png",
  externalSiteUrl: "https://format.example",
  eventWebsiteUrl: "https://event.example",
  updatedAt: "2026-09-09T12:00:00.000Z",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// Never `public-races`: a catalogue change must not recompute every race page's detail.
const DETAIL_TAGS = [`public-race:${baseRace.id}`, `public-edition:${baseRace.editionId}`, `public-event:${baseRace.eventId}`];

describe("public race detail", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns a sanitized runner-facing detail without emergency or last-minute content", async () => {
    const gpx = `<?xml version="1.0"?><gpx><trk><trkseg>
      <trkpt lat="45" lon="6"><ele>500</ele></trkpt>
      <trkpt lat="45.01" lon="6.01"><ele>700</ele></trkpt>
    </trkseg></trk></gpx>`;
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) {
        return jsonResponse([{
          id: baseRace.id,
          event_id: baseRace.eventId,
          edition_id: baseRace.editionId,
          elevation_loss_m: 1800,
          min_alt_m: 500,
          max_alt_m: 1700,
          gpx_storage_path: "catalog/race.gpx",
          participation_mode: "solo",
          racebook_is_live: true,
          organizer_details: { schedule: { startTime: "06:00", finishCutoffTime: "18:00" } },
        }]);
      }
      if (url.includes("/rest/v1/race_events?")) {
        return jsonResponse([{
          id: baseRace.eventId,
          is_live: true,
          organizer_details: {
            officialWebsiteUrl: "https://event.example",
            instagramUrl: "https://instagram.com/event",
            emergencyContact: { name: "PC course", phone: "0612345678" },
            services: { supporters: "Zone supporters", lastMinuteMessage: "message privé" },
          },
        }]);
      }
      if (url.includes("/rest/v1/race_event_editions?")) {
        return jsonResponse([{
          id: baseRace.editionId,
          event_id: baseRace.eventId,
          end_date: "2026-09-13",
          is_visible: true,
        }]);
      }
      if (url.includes("/rest/v1/organizer_racebook_module_settings?")) {
        return jsonResponse([
          { id: "55555555-5555-4555-8555-555555555551", edition_id: baseRace.editionId, race_id: null, module_key: "services", is_enabled: true },
        ]);
      }
      if (url.includes("/rest/v1/organizer_edition_entitlements?")) {
        return jsonResponse([{
          id: "55555555-5555-4555-8555-555555555552",
          edition_id: baseRace.editionId,
          tier: "complete",
          source: "stripe",
          status: "active",
        }]);
      }
      if (url.includes("/rest/v1/organizer_edition_capability_grants?")) return jsonResponse([]);
      if (url.includes("/rest/v1/race_aid_stations?")) {
        return jsonResponse([{
          id: "44444444-4444-4444-8444-444444444444",
          name: "Refuge",
          km: 20,
          water_available: true,
          solid_available: true,
          assistance_allowed: false,
          notes: "Soupe chaude",
          order_index: 0,
          organizer_details: { altitudeM: 1200, cutoffTime: "12:30", dropBagAvailable: true },
        }]);
      }
      if (url.includes("/storage/v1/object/race-gpx/")) return new Response(gpx, { status: 200 });
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(baseRace);

    expect(detail).toEqual(expect.objectContaining({
      officialWebsiteUrl: "https://event.example",
      eventEndDate: "2026-09-13",
      elevationLossM: 1800,
      participationMode: "solo",
      racebookAvailableInApp: true,
      routePreview: expect.objectContaining({ points: expect.any(Array) }),
    }));
    expect(detail?.aidStations[0]).toEqual({
      id: "44444444-4444-4444-8444-444444444444",
      name: "Refuge",
      distanceKm: 20,
      waterAvailable: true,
      solidAvailable: true,
    });
    expect(detail?.aidStationDetails?.[0]).toEqual(expect.objectContaining({ name: "Refuge", altitudeM: 1200, dropBagAvailable: true }));
    expect(detail?.practical.services.supporters).toBe("Zone supporters");
    expect(JSON.stringify(detail)).not.toContain("0612345678");
    expect(JSON.stringify(detail)).not.toContain("message privé");
    expect(fetchMock.mock.calls[0]?.[0]).toContain("web_catalog_is_live=eq.true&is_public=eq.true");
    expect(fetchMock.mock.calls.find(([url]) => String(url).includes("race_event_editions?"))?.[0]).not.toContain("is_visible=eq.true");
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({
      next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: DETAIL_TAGS },
    }));
    for (const endpoint of ["organizer_racebook_module_settings?", "organizer_edition_entitlements?"]) {
      const publicModuleCall = fetchMock.mock.calls.find(([url]) => String(url).includes(endpoint));
      expect(publicModuleCall?.[1]).toEqual(expect.objectContaining({
        next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: DETAIL_TAGS },
      }));
      expect(publicModuleCall?.[1]).not.toEqual(expect.objectContaining({ cache: "no-store" }));
    }
    const gpxCall = fetchMock.mock.calls.find(([url]) => String(url).includes("/storage/v1/object/race-gpx/"));
    expect(gpxCall?.[1]).toEqual(expect.objectContaining({ next: { revalidate: 31_536_000 } }));
  });

  it("refuses rich content when the parent event is no longer public", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse([{
        id: baseRace.id,
        event_id: baseRace.eventId,
        gpx_storage_path: "catalog/private.gpx",
        organizer_details: {},
      }]))
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicRaceDetail(baseRace)).resolves.toBeNull();
  });

  it("masks a populated module above the active edition tier", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) return jsonResponse([{
        id: baseRace.id,
        event_id: baseRace.eventId,
        edition_id: baseRace.editionId,
        racebook_is_live: true,
        organizer_details: {},
      }]);
      if (url.includes("/rest/v1/race_events?")) return jsonResponse([{
        id: baseRace.eventId,
        is_live: true,
        organizer_details: { services: { supporters: "Contenu Complet privé" } },
      }]);
      if (url.includes("/rest/v1/race_event_editions?")) return jsonResponse([{
        id: baseRace.editionId,
        event_id: baseRace.eventId,
        end_date: "2026-09-13",
      }]);
      if (url.includes("/rest/v1/organizer_racebook_module_settings?")) return jsonResponse([{
        id: "55555555-5555-4555-8555-555555555553",
        edition_id: baseRace.editionId,
        race_id: null,
        module_key: "services",
        is_enabled: true,
      }]);
      if (url.includes("/rest/v1/organizer_edition_entitlements?")) return jsonResponse([{
        id: "55555555-5555-4555-8555-555555555554",
        edition_id: baseRace.editionId,
        tier: "essential",
        source: "stripe",
        status: "active",
      }]);
      if (url.includes("/rest/v1/organizer_edition_capability_grants?")) return jsonResponse([]);
      if (url.includes("/rest/v1/race_aid_stations?")) return jsonResponse([]);
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(baseRace);

    expect(detail?.practical.services.supporters).toBeNull();
    expect(JSON.stringify(detail)).not.toContain("Contenu Complet privé");
  });

  it("returns only the public aid-station summary when an organizer has no active offer", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) return jsonResponse([{
        id: baseRace.id,
        event_id: baseRace.eventId,
        edition_id: baseRace.editionId,
        racebook_is_live: false,
        organizer_details: {},
      }]);
      if (url.includes("/rest/v1/race_events?")) return jsonResponse([{ id: baseRace.eventId, is_live: true, organizer_details: {} }]);
      if (url.includes("/rest/v1/race_event_editions?")) return jsonResponse([{ id: baseRace.editionId, event_id: baseRace.eventId, end_date: "2026-09-13" }]);
      if (url.includes("/rest/v1/organizer_racebook_module_settings?")) return jsonResponse([]);
      if (url.includes("/rest/v1/race_event_organizers?")) return jsonResponse([{ id: "77777777-7777-4777-8777-777777777777" }]);
      if (url.includes("/rest/v1/organizer_edition_entitlements?")) return jsonResponse([]);
      if (url.includes("/rest/v1/organizer_edition_capability_grants?")) return jsonResponse([]);
      if (url.includes("/rest/v1/race_aid_stations?")) return jsonResponse([{
        id: "44444444-4444-4444-8444-444444444444",
        name: "Refuge",
        km: 20,
        water_available: true,
        solid_available: false,
        assistance_allowed: true,
        notes: "note privée",
        organizer_details: { cutoffTime: "12:30", dropBagAvailable: true },
      }]);
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(baseRace);

    expect(detail?.aidStations).toEqual([expect.objectContaining({ name: "Refuge", distanceKm: 20, waterAvailable: true, solidAvailable: false })]);
    expect(detail?.aidStationDetails).toBeNull();
    expect(JSON.stringify(detail)).not.toMatch(/12:30|note privée|dropBagAvailable|assistanceAllowed/);
    const stationUrl = String(fetchMock.mock.calls.find(([url]) => String(url).includes("race_aid_stations?"))?.[0]);
    expect(stationUrl).not.toMatch(/assistance_allowed|notes|organizer_details/);
  });

  describe("catalogue schedule without a published Livret", () => {
    const stubCatalogueRace = ({
      schedule = {},
      station = { cutoffTime: "12:30" },
      organizers = [],
      organizersStatus = 200,
      racebookIsLive = false,
      settings = [],
    }: {
      schedule?: Record<string, unknown>;
      station?: Record<string, unknown>;
      organizers?: unknown[];
      organizersStatus?: number;
      racebookIsLive?: boolean;
      settings?: unknown[];
    } = {}) => {
      const fetchMock = vi.fn().mockImplementation((url: string) => {
        if (url.includes("/rest/v1/races?")) return jsonResponse([{
          id: baseRace.id,
          event_id: baseRace.eventId,
          edition_id: baseRace.editionId,
          racebook_is_live: racebookIsLive,
          organizer_details: {
            schedule: { startTime: "06:00", finishCutoffTime: "18:00", cutoffNote: "Temps limite 12 h.", note: "note interne", ...schedule },
            access: { startAddress: "adresse privée" },
          },
        }]);
        if (url.includes("/rest/v1/race_events?")) return jsonResponse([{ id: baseRace.eventId, is_live: true, organizer_details: {} }]);
        if (url.includes("/rest/v1/race_event_editions?")) return jsonResponse([{ id: baseRace.editionId, event_id: baseRace.eventId, end_date: "2026-09-12" }]);
        if (url.includes("/rest/v1/race_event_organizers?")) return jsonResponse(organizers, organizersStatus);
        if (url.includes("/rest/v1/organizer_racebook_module_settings?")) return jsonResponse(settings);
        if (url.includes("/rest/v1/organizer_edition_entitlements?")) return jsonResponse([{ tier: "essential", status: "active" }]);
        if (url.includes("/rest/v1/organizer_edition_capability_grants?")) return jsonResponse([]);
        if (url.includes("/rest/v1/race_aid_stations?")) return jsonResponse([
          {
            id: "44444444-4444-4444-8444-444444444444",
            name: "Refuge",
            km: 20,
            notes: "note privée",
            organizer_details: { altitudeM: 1234, dropBagAvailable: true, organizerNote: "consigne privée", ...station },
          },
          { id: "44444444-4444-4444-8444-444444444445", name: "Col", km: 30, organizer_details: { altitudeM: 1900 } },
        ]);
        return jsonResponse([], 404);
      });
      vi.stubGlobal("fetch", fetchMock);
      return fetchMock;
    };
    const hiddenSchedule = { startTime: null, finishCutoffTime: null, finishCutoffDayOffset: null, cutoffNote: null, note: null };

    it("shows the start and cutoffs, and nothing else, when no organizer manages the event", async () => {
      const fetchMock = stubCatalogueRace({ schedule: { sourceEdition: 2026 }, station: { cutoffTime: "12:30", edition: 2026 } });
      const detail = await getPublicRaceDetail(baseRace);

      expect(detail?.practical.schedule).toEqual({
        startTime: "06:00", finishCutoffTime: "18:00", finishCutoffDayOffset: null, cutoffNote: "Temps limite 12 h.", note: null,
      });
      expect(detail?.aidStations).toHaveLength(2);
      expect(detail?.aidStationDetails).toEqual([expect.objectContaining({ name: "Refuge", cutoffTime: "12:30", altitudeM: null, dropBagAvailable: false, note: null })]);
      expect(detail?.racebookAvailable).toBe(false);
      expect(JSON.stringify(detail)).not.toMatch(/privée|note interne|1234|1900/);
      const organizerCall = fetchMock.mock.calls.find(([url]) => String(url).includes("race_event_organizers?"));
      expect(organizerCall?.[1]).toEqual(expect.objectContaining({
        next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: DETAIL_TAGS },
      }));
    });

    it("hides them when the event has or had an organizer", async () => {
      const fetchMock = stubCatalogueRace({ organizers: [{ id: "77777777-7777-4777-8777-777777777777" }] });
      const detail = await getPublicRaceDetail(baseRace);

      expect(detail?.practical.schedule).toEqual(hiddenSchedule);
      expect(detail?.aidStationDetails).toBeNull();
      expect(detail?.aidStations).toHaveLength(2);
      // Revoked memberships are not filtered out: their draft may still be stored.
      expect(String(fetchMock.mock.calls.find(([url]) => String(url).includes("race_event_organizers?"))?.[0])).not.toContain("revoked_at");
    });

    it("hides them when the organizer lookup is refused", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      stubCatalogueRace({ organizersStatus: 403 });
      const detail = await getPublicRaceDetail(baseRace);

      expect(detail?.practical.schedule).toEqual(hiddenSchedule);
      expect(detail?.aidStationDetails).toBeNull();
    });

    it("hides them when the aid-station module is disabled for the race", async () => {
      stubCatalogueRace({ settings: [{ race_id: baseRace.id, module_key: "aid_stations", is_enabled: false }] });
      const detail = await getPublicRaceDetail(baseRace);

      expect(detail?.practical.schedule).toEqual(hiddenSchedule);
      expect(detail?.aidStationDetails).toBeNull();
    });

    it.each([
      ["provisional", { provisional: true }],
      ["from an older edition", { sourceEdition: 2025 }],
    ])("hides a schedule that is %s", async (_label, provenance) => {
      stubCatalogueRace({ schedule: provenance });
      expect((await getPublicRaceDetail(baseRace))?.practical.schedule).toEqual(hiddenSchedule);
    });

    it.each([{ provisional: true }, { edition: 2025 }, { source_edition: "2025" }])("hides a station cutoff marked %j", async (provenance) => {
      stubCatalogueRace({ station: { cutoffTime: "12:30", ...provenance } });
      const detail = await getPublicRaceDetail(baseRace);

      expect(detail?.aidStationDetails).toBeNull();
      expect(detail?.practical.schedule.startTime).toBe("06:00");
    });

    it("keeps only the start when the note dates the cutoff from another year", async () => {
      stubCatalogueRace({ schedule: { cutoffNote: "Arrivée 18h00 (données 2025)." } });
      expect((await getPublicRaceDetail(baseRace))?.practical.schedule).toEqual({ ...hiddenSchedule, startTime: "06:00" });
    });

    it("drops a note that only says the cutoffs are unknown", async () => {
      stubCatalogueRace({ schedule: { finishCutoffTime: null, cutoffNote: "Aucune barrière horaire 2026 publiée." } });
      expect((await getPublicRaceDetail(baseRace))?.practical.schedule.cutoffNote).toBeNull();
    });

    it("drops a finish clock that can only be on a later day", async () => {
      stubCatalogueRace({ schedule: { startTime: "18:00", finishCutoffTime: "20:00", cutoffNote: "Arrivée dim. 20h00." } });
      expect((await getPublicRaceDetail(baseRace))?.practical.schedule).toEqual({
        ...hiddenSchedule, startTime: "18:00", cutoffNote: "Arrivée dim. 20h00.",
      });
    });

    it("leaves a published Livret unchanged, without the organizer lookup", async () => {
      const fetchMock = stubCatalogueRace({ racebookIsLive: true, schedule: { provisional: true } });
      const detail = await getPublicRaceDetail(baseRace);

      expect(detail?.practical.schedule).toEqual(expect.objectContaining({ startTime: "06:00", note: "note interne" }));
      expect(detail?.aidStationDetails).toHaveLength(2);
      expect(detail?.aidStationDetails?.[0]).toEqual(expect.objectContaining({ altitudeM: 1234, note: "consigne privée" }));
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes("race_event_organizers?"))).toBe(false);
    });
  });

  it("hides every aid-station projection after an explicit module opt-out", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) return jsonResponse([{ id: baseRace.id, event_id: baseRace.eventId, edition_id: baseRace.editionId, racebook_is_live: true, organizer_details: {} }]);
      if (url.includes("/rest/v1/race_events?")) return jsonResponse([{ id: baseRace.eventId, is_live: true, organizer_details: {} }]);
      if (url.includes("/rest/v1/race_event_editions?")) return jsonResponse([{ id: baseRace.editionId, event_id: baseRace.eventId, end_date: "2026-09-13" }]);
      if (url.includes("/rest/v1/organizer_racebook_module_settings?")) return jsonResponse([{ race_id: baseRace.id, module_key: "aid_stations", is_enabled: false }]);
      if (url.includes("/rest/v1/organizer_edition_entitlements?")) return jsonResponse([{ tier: "essential", status: "active" }]);
      if (url.includes("/rest/v1/organizer_edition_capability_grants?")) return jsonResponse([]);
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(baseRace);

    expect(detail?.aidStations).toEqual([]);
    expect(detail?.aidStationDetails).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("race_aid_stations?"))).toBe(false);
  });

  it("applies active complimentary feature grants to public modules", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) return jsonResponse([{ id: baseRace.id, event_id: baseRace.eventId, edition_id: baseRace.editionId, racebook_is_live: true, organizer_details: {} }]);
      if (url.includes("/rest/v1/race_events?")) return jsonResponse([{ id: baseRace.eventId, is_live: true, organizer_details: { services: { supporters: "Zone publique offerte" } } }]);
      if (url.includes("/rest/v1/race_event_editions?")) return jsonResponse([{ id: baseRace.editionId, event_id: baseRace.eventId, end_date: "2026-09-13" }]);
      if (url.includes("/rest/v1/organizer_racebook_module_settings?")) return jsonResponse([{ race_id: null, module_key: "services", is_enabled: true }]);
      if (url.includes("/rest/v1/organizer_edition_entitlements?")) return jsonResponse([]);
      if (url.includes("/rest/v1/organizer_edition_capability_grants?")) return jsonResponse([{
        id: "66666666-6666-4666-8666-666666666666",
        edition_id: baseRace.editionId,
        capability_key: "module.services",
        status: "active",
        granted_by: null,
        granted_at: "2026-09-01T00:00:00Z",
        revoked_by: null,
        revoked_at: null,
      }]);
      if (url.includes("/rest/v1/race_aid_stations?")) return jsonResponse([]);
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(baseRace);

    expect(detail?.practical.services.supporters).toBe("Zone publique offerte");
  });

  it("downsamples long GPX files while preserving the first and last points", () => {
    const points = Array.from({ length: 1_201 }, (_, index) =>
      `<trkpt lat="45.${String(index).padStart(4, "0")}" lon="6"><ele>${500 + index}</ele></trkpt>`,
    ).join("");
    const preview = buildPublicRaceRoutePreview(`<gpx><trk><trkseg>${points}</trkseg></trk></gpx>`);

    expect(preview.points.length).toBeLessThanOrEqual(602);
    expect(preview.points[0]?.elevationM).toBe(500);
    expect(preview.points.at(-1)?.elevationM).toBe(1700);
  });

  it("keeps the detail available when the GPX is invalid", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const standaloneRace = { ...baseRace, eventId: null, editionId: null };
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) {
        return jsonResponse([{
          id: standaloneRace.id,
          event_id: null,
          edition_id: null,
          gpx_storage_path: "catalog/invalid.gpx",
          racebook_is_live: true,
          organizer_details: {},
        }]);
      }
      if (url.includes("/rest/v1/race_aid_stations?")) return jsonResponse([]);
      if (url.includes("/storage/v1/object/race-gpx/")) return new Response("not a GPX file", { status: 200 });
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(standaloneRace);

    expect(detail).not.toBeNull();
    expect(detail?.routePreview).toBeNull();
  });

  it("does not request Storage when no GPX object exists", async () => {
    const standaloneRace = { ...baseRace, eventId: null, editionId: null };
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/rest/v1/races?")) {
        return jsonResponse([{
          id: standaloneRace.id,
          event_id: null,
          edition_id: null,
          gpx_storage_path: null,
          racebook_is_live: true,
          organizer_details: {},
        }]);
      }
      if (url.includes("/rest/v1/race_aid_stations?")) return jsonResponse([]);
      return jsonResponse([], 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const detail = await getPublicRaceDetail(standaloneRace);

    expect(detail?.routePreview).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/storage/v1/object/"))).toBe(false);
  });
});
