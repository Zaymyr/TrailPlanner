import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const mocks = vi.hoisted(() => ({ requireAdminAuth: vi.fn() }));
vi.mock("../../../../../lib/organizer", () => ({
  requireAdminAuth: mocks.requireAdminAuth,
  serviceHeaders: () => ({}),
  jsonError: (message: string, status: number) => Response.json({ message }, { status }),
}));
vi.mock("../../../../../lib/admin-audit-log", () => ({
  withAdminAudit: (handler: unknown) => handler,
  auditBody: () => ({}),
  auditResponse: () => ({}),
}));

const config = { supabaseUrl: "https://db.example.com", supabaseServiceRoleKey: "service" };
const raceId = "11111111-1111-4111-8111-111111111111";
// 0 → 10 m in 1 m steps then back to 0: 10 m D+ / 10 m D-.
const gpx = `<?xml version="1.0"?><gpx version="1.1"><trk><trkseg>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
  .map((ele, index) => `<trkpt lat="47.${String(1000 + index)}" lon="-2.1"><ele>${ele}</ele></trkpt>`)
  .join("")}</trkseg></trk></gpx>`;

const request = (body: unknown) =>
  new NextRequest("http://localhost/api/admin/race-catalog/gpx-elevation-recompute", { method: "POST", body: JSON.stringify(body) });

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("POST /api/admin/race-catalog/gpx-elevation-recompute", () => {
  it("reports the change without writing on a dry run", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ user: { id: "admin" }, serviceConfig: config });
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(Response.json([{ id: raceId, name: "Trail 56 km", gpx_storage_path: "a.gpx", elevation_gain_m: "4", elevation_loss_m: "4" }]))
      .mockResolvedValueOnce(new Response(gpx));

    const response = await POST(request({ dryRun: true }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(payload).toMatchObject({
      dryRun: true,
      processed: 1,
      changes: [{ raceId, before: { gainM: 4, lossM: 4 }, after: { gainM: 10, lossM: 10 } }],
      nextAfterId: null,
    });
  });

  it("patches only the races whose GPX value differs", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ user: { id: "admin" }, serviceConfig: config });
    const otherId = "22222222-2222-4222-8222-222222222222";
    const fetchSpy = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        Response.json([
          { id: raceId, name: "A", gpx_storage_path: "a.gpx", elevation_gain_m: 4, elevation_loss_m: 4 },
          { id: otherId, name: "B", gpx_storage_path: "b.gpx", elevation_gain_m: 10, elevation_loss_m: 10 },
        ])
      )
      .mockResolvedValueOnce(new Response(gpx))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(gpx));

    const response = await POST(request({ dryRun: false, limit: 2 }));
    const payload = await response.json();

    expect(payload).toMatchObject({ changes: [{ raceId }], unchanged: 1, nextAfterId: otherId });
    const patchCalls = fetchSpy.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "PATCH");
    expect(patchCalls).toHaveLength(1);
    expect(String(patchCalls[0][0])).toContain(`id=eq.${raceId}`);
    expect(JSON.parse(String((patchCalls[0][1] as RequestInit).body))).toEqual({ elevation_gain_m: 10, elevation_loss_m: 10 });
  });

  it("keeps going when one GPX cannot be read", async () => {
    mocks.requireAdminAuth.mockResolvedValue({ user: { id: "admin" }, serviceConfig: config });
    vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(Response.json([{ id: raceId, name: "A", gpx_storage_path: "a.gpx", elevation_gain_m: 4, elevation_loss_m: 4 }]))
      .mockResolvedValueOnce(new Response("missing", { status: 404 }));

    const response = await POST(request({ dryRun: false }));

    expect(response.status).toBe(207);
    expect(await response.json()).toMatchObject({ changes: [], failures: [{ raceId, message: "GPX illisible (HTTP 404)" }] });
  });
});
