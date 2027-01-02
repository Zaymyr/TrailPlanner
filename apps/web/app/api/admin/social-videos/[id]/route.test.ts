import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ gate: vi.fn(), confirm: vi.fn(), insertMany: vi.fn() }));
vi.mock("../../../../../lib/video-render-api", async () => ({
  ...(await vi.importActual<typeof import("../../../../../lib/video-render-api")>("../../../../../lib/video-render-api")),
  authorizeVideoAdmin: mocks.gate,
}));
vi.mock("../../../../../lib/social-video-uploads", async () => ({
  ...(await vi.importActual<typeof import("../../../../../lib/social-video-uploads")>("../../../../../lib/social-video-uploads")),
  confirmVideoUpload: mocks.confirm,
}));
vi.mock("../../../../../lib/social-posts", async () => ({
  ...(await vi.importActual<typeof import("../../../../../lib/social-posts")>("../../../../../lib/social-posts")),
  createSocialPostRepository: () => ({ insertMany: mocks.insertMany }),
}));

import { renderJsonError } from "../../../../../lib/video-render-api";
import { POST } from "./route";

const id = "33333333-3333-4333-8333-333333333333";
const call = (body: Record<string, unknown>) =>
  POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ caption: "Le mur", hashtags: ["trail"], platforms: ["instagram", "facebook"], isAiGenerated: true, scheduledAtLocal: null, ...body }) }), { params: { id } });

describe("posts of an uploaded video", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2027-01-04T10:00:00Z"), toFake: ["Date"] });
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.gate.mockResolvedValue({ ok: true, value: { userId: "admin", supabase: { supabaseUrl: "https://db", supabaseServiceRoleKey: "s" } } });
    mocks.confirm.mockResolvedValue({ id, title: "Le mur", uploaded_at: "2027-01-04T09:59:00Z" });
    mocks.insertMany.mockImplementation(async (rows: Record<string, unknown>[]) => rows);
  });
  afterEach(() => vi.useRealTimers());

  it("schedules both networks at the chosen Paris time", async () => {
    const response = await call({ scheduledAtLocal: "2027-01-05T18:30" });
    expect(response.status).toBe(201);
    expect(mocks.insertMany.mock.calls[0][0]).toEqual([
      expect.objectContaining({ platform: "instagram", status: "scheduled", scheduled_at: "2027-01-05T17:30:00.000Z" }),
      expect.objectContaining({ platform: "facebook", status: "scheduled", scheduled_at: "2027-01-05T17:30:00.000Z" }),
    ]);
  });

  it("creates drafts without a time, and nothing for a past time, a missing file or a visitor", async () => {
    await call({});
    expect(mocks.insertMany.mock.calls[0][0][0]).toMatchObject({ status: "draft", scheduled_at: null });
    mocks.insertMany.mockClear();
    expect((await call({ scheduledAtLocal: "2027-01-03T18:30" })).status).toBe(400);
    mocks.confirm.mockResolvedValue(null);
    expect((await call({})).status).toBe(409);
    mocks.gate.mockResolvedValue({ ok: false, response: renderJsonError("Not authorized.", 403) });
    expect((await call({})).status).toBe(403);
    expect(mocks.insertMany).not.toHaveBeenCalled();
  });
});
