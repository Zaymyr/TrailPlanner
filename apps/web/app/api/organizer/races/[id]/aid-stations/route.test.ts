import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PUT } from "./route";

const raceId = "11111111-1111-1111-1111-111111111111";
const existingStationId = "22222222-2222-2222-2222-222222222222";
const newStationId = "33333333-3333-3333-3333-333333333333";

const buildJsonResponse = (payload: unknown, options: { status?: number } = {}) =>
  new Response(JSON.stringify(payload), {
    status: options.status ?? 200,
    headers: { "content-type": "application/json" },
  });

const putRequest = (body: Record<string, unknown>) =>
  new NextRequest(`http://localhost/api/organizer/races/${raceId}/aid-stations`, {
    method: "PUT",
    headers: {
      authorization: "Bearer user-token",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

// Covered in lib/public-catalog-state.test.ts: these tests answer `fetch` call by call.
vi.mock("../../../../../../lib/public-catalog-state", () => ({
  readPublicCatalogState: async () => "state",
  hasPublicCatalogChanged: async () => false,
}));

describe("/api/organizer/races/[id]/aid-stations", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("persists water, solid, and assistance service flags", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce(
        buildJsonResponse([
          {
            id: existingStationId,
            name: "Refuge",
            km: 12.5,
            water_available: true,
            solid_available: false,
            assistance_allowed: true,
            notes: "Water only",
            order_index: 0,
            organizer_details: {
              stationType: "solid",
              cutoffTime: "12:30",
              dropBagAvailable: true,
            },
          },
          {
            id: newStationId,
            name: "Col",
            km: 24,
            water_available: false,
            solid_available: true,
            assistance_allowed: false,
            notes: null,
            order_index: 1,
            organizer_details: {
              stationType: "assistance",
              altitudeM: 1800,
            },
          },
        ])
      );

    const response = await PUT(
      putRequest({
        aidStations: [
          {
            id: existingStationId,
            name: "Refuge",
            distanceKm: 12.49,
            waterRefill: true,
            solidRefill: false,
            assistanceAllowed: true,
            notes: "Water only",
            organizerDetails: {
              stationType: "solid",
              cumulativeElevationGainM: 900,
              cumulativeElevationLossM: null,
              altitudeM: null,
              cutoffTime: "12:30",
              dropBagAvailable: true,
              organizerNote: "Controle materiel",
            },
          },
          {
            name: "Col",
            distanceKm: 24,
            waterRefill: false,
            solidRefill: true,
            assistanceAllowed: false,
            notes: "",
            organizerDetails: {
              stationType: "assistance",
              cumulativeElevationGainM: null,
              cumulativeElevationLossM: null,
              altitudeM: 1800,
              cutoffTime: null,
              dropBagAvailable: false,
              organizerNote: null,
            },
          },
        ],
      }),
      { params: { id: raceId } }
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.aidStations[0].solid_available).toBe(false);
    expect(payload.aidStations[1].assistance_allowed).toBe(false);
    expect(payload.aidStations[0].organizerDetails.cutoffTime).toBe("12:30");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(String(mockFetch.mock.calls[0]?.[0])).toContain("/rest/v1/rpc/replace_race_aid_stations");
    const rpcBody = JSON.parse(mockFetch.mock.calls[0]?.[1]?.body as string);
    expect(rpcBody).toMatchObject({ p_race_id: raceId });
    expect(rpcBody.p_items).toMatchObject([
      {
        id: existingStationId,
        water_available: true,
        solid_available: false,
        assistance_allowed: true,
        organizer_details: {
          stationType: "solid",
          cutoffTime: "12:30",
          dropBagAvailable: true,
        },
      },
      {
        id: null,
        water_available: false,
        solid_available: true,
        assistance_allowed: false,
        organizer_details: {
          stationType: "assistance",
          altitudeM: 1800,
        },
      },
    ]);
  });

  it("returns an error without issuing partial follow-up writes when replacement fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(buildJsonResponse({ message: "constraint failed" }, { status: 409 }));

    const response = await PUT(
      putRequest({
        aidStations: [{ name: "Ravito", distanceKm: 12, waterRefill: true }],
      }),
      { params: { id: raceId } }
    );

    expect(response.status).toBe(502);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(fetch).mock.calls[0]?.[0])).toContain("/rest/v1/rpc/replace_race_aid_stations");
  });

  it("sorts aid stations by distance before assigning order indexes", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce(buildJsonResponse([]));

    const response = await PUT(
      putRequest({
        aidStations: [
          {
            id: existingStationId,
            name: "Ravito 32",
            distanceKm: 32,
            waterRefill: true,
            solidRefill: true,
            assistanceAllowed: true,
            organizerDetails: {
              cumulativeElevationGainM: null,
              cumulativeElevationLossM: null,
              cutoffTime: null,
              dropBagAvailable: false,
              organizerNote: null,
            },
          },
          {
            name: "Ravito 12",
            distanceKm: 12,
            waterRefill: true,
            solidRefill: true,
            assistanceAllowed: true,
            organizerDetails: {
              cumulativeElevationGainM: null,
              cumulativeElevationLossM: null,
              cutoffTime: null,
              dropBagAvailable: false,
              organizerNote: null,
            },
          },
          {
            name: "Ravito 23",
            distanceKm: 23,
            waterRefill: true,
            solidRefill: true,
            assistanceAllowed: true,
            organizerDetails: {
              cumulativeElevationGainM: null,
              cumulativeElevationLossM: null,
              cutoffTime: null,
              dropBagAvailable: false,
              organizerNote: null,
            },
          },
        ],
      }),
      { params: { id: raceId } }
    );

    expect(response.status).toBe(200);

    const rpcBody = JSON.parse(mockFetch.mock.calls[0]?.[1]?.body as string);
    expect(rpcBody.p_items).toMatchObject([
      { name: "Ravito 12", km: 12, order_index: 0 },
      { name: "Ravito 23", km: 23, order_index: 1 },
      { name: "Ravito 32", km: 32, order_index: 2 },
    ]);
  });
});

vi.mock("../../../../../../lib/http", () => ({
  withSecurityHeaders: (response: Response) => response,
}));

vi.mock("../../../../../../lib/organizer-module-settings", () => ({
  isOrganizerRaceModuleSelected: () => Promise.resolve(true),
}));

vi.mock("../../../../../../lib/organizer", () => ({
  jsonError: (message: string, status: number) => Response.json({ message }, { status }),
  loadRaceForOrganizer: () => Promise.resolve({
    id: raceId,
    event_id: "44444444-4444-4444-4444-444444444444",
    edition_id: "55555555-5555-4555-8555-555555555555",
  }),
  requireOrganizerAuth: () =>
    Promise.resolve({
      user: { id: "00000000-0000-0000-0000-000000000001" },
      serviceConfig: {
        supabaseUrl: "https://supabase.example",
        supabaseServiceRoleKey: "service-key",
      },
    }),
  serviceHeaders: (_serviceConfig: unknown, contentType = "application/json") => ({
    apikey: "service-key",
    Authorization: "Bearer service-key",
    ...(contentType ? { "Content-Type": contentType } : {}),
  }),
  uuidParamSchema: {
    safeParse: (params: { id?: string }) =>
      typeof params.id === "string"
        ? { success: true, data: { id: params.id } }
        : { success: false },
  },
}));
