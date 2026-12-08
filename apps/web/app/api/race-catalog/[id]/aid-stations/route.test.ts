import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getPublicRaces, getPublicRaceDetail } = vi.hoisted(() => ({
  getPublicRaces: vi.fn(),
  getPublicRaceDetail: vi.fn(),
}));

vi.mock("../../../../../lib/public-races", () => ({ getPublicRaces }));
vi.mock("../../../../../lib/public-race-detail", () => ({ getPublicRaceDetail }));
vi.mock("../../../../../lib/supabase", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getSupabaseAnonConfig: () => ({ supabaseUrl: "https://db.test", supabaseAnonKey: "anon" }),
}));

import { GET } from "./route";

const raceId = "11111111-1111-4111-8111-111111111111";
const stationId = "22222222-2222-4222-8222-222222222222";
const get = () => GET(new NextRequest(`http://localhost/api/race-catalog/${raceId}/aid-stations`), { params: { id: raceId } });

describe("GET /api/race-catalog/[id]/aid-stations", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    getPublicRaces.mockResolvedValue([{ id: raceId }]);
    getPublicRaceDetail.mockResolvedValue({
      aidStations: [
        { id: stationId, name: "Saint-Savournin", distanceKm: 10, waterAvailable: true, solidAvailable: false },
        { id: "33333333-3333-4333-8333-333333333333", name: "Pichauris", distanceKm: 18, waterAvailable: true, solidAvailable: true },
      ],
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("returns the rows the anon read sees", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify([
      { id: stationId, name: "Live", km: 5, water_available: true, order_index: 0 },
    ])));
    const body = await (await get()).json();
    expect(body.aidStations.map((row: { name: string }) => row.name)).toEqual(["Live"]);
    expect(getPublicRaceDetail).not.toHaveBeenCalled();
  });

  it("falls back to the public course-page summary when the Livret coureur is not live", async () => {
    fetchMock.mockResolvedValue(new Response("[]"));
    const body = await (await get()).json();
    expect(body.aidStations).toEqual([
      { id: stationId, name: "Saint-Savournin", km: 10, water_available: true, solid_available: false, order_index: 0 },
      { id: "33333333-3333-4333-8333-333333333333", name: "Pichauris", km: 18, water_available: true, solid_available: true, order_index: 1 },
    ]);
  });

  it("returns no station for a race that is not web-public", async () => {
    fetchMock.mockResolvedValue(new Response("[]"));
    getPublicRaces.mockResolvedValue([]);
    const body = await (await get()).json();
    expect(body.aidStations).toEqual([]);
  });
});
