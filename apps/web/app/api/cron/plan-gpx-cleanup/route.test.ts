import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ clean: vi.fn() }));

vi.mock("../../../../lib/plan-gpx-cleanup", () => ({ cleanOrphanPlanGpx: mocks.clean }));
vi.mock("../../../../lib/supabase", () => ({
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://db.test", supabaseServiceRoleKey: "service" }),
}));

import { POST } from "./route";

const call = (authorization?: string) =>
  POST(new Request("http://localhost/api/cron/plan-gpx-cleanup", { method: "POST", headers: authorization ? { authorization } : {} }));

describe("/api/cron/plan-gpx-cleanup", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "secret");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    mocks.clean.mockReset();
  });

  it("deletes nothing without the cron secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect(mocks.clean).not.toHaveBeenCalled();
  });

  it("reports the result, and a failure as an error", async () => {
    mocks.clean.mockResolvedValueOnce({ deleted: 2, freedBytes: 15 });
    const response = await call("Bearer secret");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, deleted: 2, freedBytes: 15 });
    mocks.clean.mockRejectedValueOnce(new Error("down"));
    expect((await call("Bearer secret")).status).toBe(502);
  });
});
