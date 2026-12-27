import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getPublicRaces, getPublicRaceDetail } = vi.hoisted(() => ({
  getPublicRaces: vi.fn(),
  getPublicRaceDetail: vi.fn(),
}));

vi.mock("../../../../lib/public-races", () => ({ getPublicRaces }));
vi.mock("../../../../lib/public-race-detail", () => ({ getPublicRaceDetail }));

import { GET, POST } from "./route";

const raceId = "11111111-1111-4111-8111-111111111111";
const race = { id: raceId, name: "Trail test", slug: "trail-test", distanceKm: 20, elevationGainM: 1000 };
const detail = {
  ...race,
  date: "2027-06-12",
  elevationLossM: 1000,
  routePreview: {
    points: [
      { distanceKm: 0, elevationM: 200, lat: 45, lon: 6 },
      { distanceKm: 10, elevationM: 1200, lat: 45.1, lon: 6.1 },
      { distanceKm: 20, elevationM: 200, lat: 45.2, lon: 6.2 },
    ],
    stats: { distanceKm: 20, gainM: 1000, lossM: 1000, minAltM: 200, maxAltM: 1200 },
  },
  aidStations: [{ id: "a", name: "Sommet", distanceKm: 10, waterAvailable: true, solidAvailable: true }],
  aidStationDetails: [{ name: "Sommet", distanceKm: 10, cutoffTime: "11h30" }],
  practical: { schedule: { startTime: "09:00", finishCutoffTime: "14:00" } },
};

let ipCounter = 0;
const request = (query: string, init: { method?: string; body?: string } = {}) =>
  new NextRequest(`http://localhost/api/race-estimate/cutoffs${query}`, {
    ...init,
    headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${(ipCounter += 1)}` },
  });
const get = (id: string) => GET(request(`?raceId=${id}`));
const post = (body: unknown) => POST(request("", { method: "POST", body: JSON.stringify(body) }));
const plan = { catalogRaceId: raceId, flatPaceMinPerKm: 6, cutoffs: [{ distanceKm: 20, limitMinutes: 300 }] };

describe("/api/race-estimate/cutoffs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getPublicRaces.mockResolvedValue([race]);
    getPublicRaceDetail.mockResolvedValue(detail);
  });

  it("gives the start and the cutoffs the course page publishes", async () => {
    const response = await get(raceId);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      startTime: "09:00",
      cutoffs: [
        { name: "Sommet", distanceKm: 10, time: "11:30", dayOffset: null },
        { name: null, distanceKm: 20, time: "14:00", dayOffset: null },
      ],
    });
  });

  it("calculates the margins on the real profile without exposing it", async () => {
    const response = await post({ ...plan, cutoffs: [...plan.cutoffs, { distanceKm: 10, limitMinutes: 150 }] });
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.usesProfile).toBe(true);
    expect(body.passages.map((passage: { distanceKm: number }) => passage.distanceKm)).toEqual([10, 20]);
    expect(JSON.stringify(body)).not.toMatch(/"lat"|elevationM|points/);
  });

  it("refuses a request without a race, a cutoff or a plausible pace", async () => {
    expect((await get("autre")).status).toBe(400);
    expect((await post({ ...plan, cutoffs: [] })).status).toBe(400);
    expect((await post({ ...plan, cutoffs: Array.from({ length: 17 }, () => plan.cutoffs[0]) })).status).toBe(400);
    expect((await post({ ...plan, flatPaceMinPerKm: 1 })).status).toBe(400);
  });

  it("refuses races that are not web-public", async () => {
    getPublicRaces.mockResolvedValue([]);
    expect((await get(raceId)).status).toBe(404);
    expect((await post(plan)).status).toBe(404);
    expect(getPublicRaceDetail).not.toHaveBeenCalled();
  });

  it("answers 503, not 404, when the catalogue cannot be read", async () => {
    getPublicRaces.mockRejectedValue(new Error("unavailable"));
    expect((await get(raceId)).status).toBe(503);
  });
});
