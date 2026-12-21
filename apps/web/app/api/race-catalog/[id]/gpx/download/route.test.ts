import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const raceId = "11111111-1111-1111-1111-111111111111";
const gpxContent = `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1"><trk><trkseg><trkpt lat="45" lon="6"/></trkseg></trk></gpx>`;

const jsonResponse = (payload: unknown) =>
  new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });

const request = (ip: string) =>
  new NextRequest(`http://localhost/api/race-catalog/${raceId}/gpx/download`, { headers: { "x-forwarded-for": ip } });

const raceRow = (organizerDetails: unknown, gpxStoragePath: string | null = "race.gpx") => ({
  id: raceId,
  slug: "Trail des Écureuils 25 km",
  gpx_storage_path: gpxStoragePath,
  organizer_details: organizerDetails,
});

describe("GET /api/race-catalog/[id]/gpx/download", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://supabase.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("serves the GPX as an attachment when the organizer allowed the download", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch
      .mockResolvedValueOnce(jsonResponse([raceRow({ gpxDisplay: { allowDownload: true } })]))
      .mockResolvedValueOnce(new Response(gpxContent, { status: 200 }));

    const response = (await GET(request("10.0.0.1"), { params: { id: raceId } })) as Response;

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/gpx+xml");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="trail-des-ecureuils-25-km.gpx"');
    expect(await response.text()).toBe(gpxContent);
    expect(String(mockFetch.mock.calls[0]?.[0])).toContain("web_catalog_is_live=eq.true&is_public=eq.true");
  });

  it("returns 404 without reading the file when the download is not allowed (default)", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch.mockResolvedValueOnce(jsonResponse([raceRow({ gpxDisplay: { showRoute: true, showElevationProfile: true } })]));

    const response = (await GET(request("10.0.0.2"), { params: { id: raceId } })) as Response;

    expect(response.status).toBe(404);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("returns 404 when the race has no GPX or is not public", async () => {
    const mockFetch = vi.mocked(fetch);
    mockFetch
      .mockResolvedValueOnce(jsonResponse([raceRow({ gpxDisplay: { allowDownload: true } }, null)]))
      .mockResolvedValueOnce(jsonResponse([]));

    expect(((await GET(request("10.0.0.3"), { params: { id: raceId } })) as Response).status).toBe(404);
    expect(((await GET(request("10.0.0.4"), { params: { id: raceId } })) as Response).status).toBe(404);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
