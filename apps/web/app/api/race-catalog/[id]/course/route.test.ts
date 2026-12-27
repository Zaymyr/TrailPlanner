import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getCourse } from "./route";
import { GET as getRawGpx } from "../gpx/route";

const raceId = "11111111-1111-1111-1111-111111111111";
const gpxContent = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test">
  <trk><name>Test</name><trkseg>
    <trkpt lat="45.0000" lon="6.0000"><ele>100</ele></trkpt>
    <trkpt lat="45.0100" lon="6.0100"><ele>250</ele></trkpt>
    <trkpt lat="45.0200" lon="6.0200"><ele>150</ele></trkpt>
  </trkseg></trk>
  <wpt lat="45.0100" lon="6.0100"><name>Ravito 1</name></wpt>
</gpx>`;

const jsonResponse = (payload: unknown) =>
  new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });

const request = (path: string, ip: string) =>
  new NextRequest(`http://localhost/api/race-catalog/${raceId}/${path}`, { headers: { "x-forwarded-for": ip } });

describe("visitor planner course without the raw GPX", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.test");
    vi.stubEnv("SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns distance, profile and waypoint aid stations without any coordinate", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse([{ id: raceId, gpx_storage_path: "race.gpx" }]))
      .mockResolvedValueOnce(new Response(gpxContent, { status: 200 }));

    const response = (await getCourse(request("course", "10.1.0.1"), { params: { id: raceId } })) as Response;
    const body = await response.text();

    expect(response.status).toBe(200);
    const { course } = JSON.parse(body);
    expect(course.distanceKm).toBeGreaterThan(2);
    expect(course.elevationProfile).toHaveLength(3);
    expect(course.waypointAidStations).toEqual([expect.objectContaining({ name: "Ravito 1" })]);
    expect(body).not.toMatch(/"lat"|"lng"|"lon"|45\.01/);
  });

  it("answers the published distance and D+ with an empty profile for a race without GPX", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse([{ id: raceId, gpx_storage_path: null, distance_km: 52.3, elevation_gain_m: 2650 }]),
    );

    const response = (await getCourse(request("course", "10.1.0.4"), { params: { id: raceId } })) as Response;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      course: { distanceKm: 52.3, elevationGainM: 2650, elevationProfile: [], waypointAidStations: [], finishName: null },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([null, 0])("refuses a race without GPX whose D+ is unknown (%s)", async (elevationGainM) => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse([{ id: raceId, gpx_storage_path: null, distance_km: 52.3, elevation_gain_m: elevationGainM }]),
    );

    const response = (await getCourse(request("course", "10.1.0.5"), { params: { id: raceId } })) as Response;

    expect(response.status).toBe(409);
  });

  it("refuses the raw GPX when the organizer did not allow the download", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse([{ id: raceId, gpx_storage_path: "race.gpx", organizer_details: { gpxDisplay: { showRoute: true } } }]),
    );

    const response = (await getRawGpx(request("gpx", "10.1.0.2"), { params: { id: raceId } })) as Response;

    expect(response.status).toBe(404);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("still serves the raw GPX when the download is allowed", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse([{ id: raceId, gpx_storage_path: "race.gpx", organizer_details: { gpxDisplay: { allowDownload: true } } }]),
      )
      .mockResolvedValueOnce(new Response(gpxContent, { status: 200 }));

    const response = (await getRawGpx(request("gpx", "10.1.0.3"), { params: { id: raceId } })) as Response;

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(gpxContent);
  });
});
