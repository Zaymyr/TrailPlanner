import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fill: vi.fn() }));

vi.mock("../../../../lib/event-geography", () => ({ fillMissingEventGeography: mocks.fill }));
vi.mock("../../../../lib/supabase", () => ({
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://db.test", supabaseServiceRoleKey: "service" }),
}));

import { POST } from "./route";

const call = (authorization?: string) =>
  POST(new Request("http://localhost/api/cron/event-geography", { method: "POST", headers: authorization ? { authorization } : {} }));
const unresolved = (reason: string) => ({ scanned: 1, updated: 0, skipped: 0, unresolved: [{ id: "1", name: "Trail", location: null, reason }] });

describe("/api/cron/event-geography", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "secret");
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    mocks.fill.mockReset();
  });

  it("rejects calls without the cron secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect(mocks.fill).not.toHaveBeenCalled();
  });

  it("succeeds when some labels have no exact commune", async () => {
    mocks.fill.mockResolvedValue(unresolved("no_exact_commune"));
    const response = await call("Bearer secret");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ ok: true, scanned: 1 });
  });

  it("fails when the register or a write failed", async () => {
    mocks.fill.mockResolvedValue(unresolved("department_unavailable"));
    expect((await call("Bearer secret")).status).toBe(502);
    mocks.fill.mockRejectedValue(new Error("down"));
    expect((await call("Bearer secret")).status).toBe(500);
  });
});
