import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ size: vi.fn(), sign: vi.fn() }));
vi.mock("./video-render", async () => ({
  ...(await vi.importActual<typeof import("./video-render")>("./video-render")),
  getVideoRenderConfig: () => ({ bucket: "b" }),
  getGoogleAccessToken: async () => "google",
  getStorageObjectSize: mocks.size,
  signStorageUrl: mocks.sign,
}));

import { buildVideoPostRows, createVideoPostsSchema, MAX_COVER_BYTES, runCoverUploadTick, runVideoUploadTick } from "./social-video-uploads";

const supabase = { supabaseUrl: "https://db", supabaseServiceRoleKey: "s" };
const request = new Request("http://localhost");
const now = new Date("2027-01-05T10:00:00Z");
const row = (overrides: Record<string, unknown> = {}) => ({
  id: "33333333-3333-4333-8333-333333333333", title: "Le mur", upload_url: null, upload_url_expires_at: null, size_bytes: null, uploaded_at: null,
  created_by: null, created_at: "2027-01-05T09:58:00Z",
  cover_requested_at: null, cover_upload_url: null, cover_upload_url_expires_at: null, cover_uploaded_at: null, ...overrides,
});

describe("video uploads", () => {
  const patches: Record<string, unknown>[] = [];
  const serve = (rows: unknown[]) => vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    if (init?.method === "PATCH") patches.push(JSON.parse(String(init.body)));
    return Response.json(init?.method === "PATCH" ? [row()] : rows);
  });
  beforeEach(() => {
    patches.length = 0;
    vi.restoreAllMocks();
    mocks.size.mockReset().mockResolvedValue(null);
    mocks.sign.mockReset().mockResolvedValue("https://storage.googleapis.com/put");
  });

  it("gives a one-hour upload URL to a row inserted without an admin, not to the others", async () => {
    serve([row(), row({ created_by: "admin" }), row({ upload_url: "https://x", upload_url_expires_at: "2027-01-05T10:30:00Z" })]);
    await expect(runVideoUploadTick(supabase, request, now)).resolves.toEqual({ arrived: 0, signed: 1 });
    expect(mocks.sign).toHaveBeenCalledWith(expect.objectContaining({ method: "PUT", objectName: "jobs/33333333-3333-4333-8333-333333333333/reel.mp4", expiresSeconds: 3600 }));
    expect(patches).toEqual([{ upload_url: "https://storage.googleapis.com/put", upload_url_expires_at: "2027-01-05T11:00:00.000Z" }]);
  });

  it("records the file once it is in the bucket and clears its URL", async () => {
    serve([row({ upload_url: "https://x", upload_url_expires_at: "2027-01-05T10:30:00Z" })]);
    mocks.size.mockResolvedValue(12_000_000);
    await expect(runVideoUploadTick(supabase, request, now)).resolves.toEqual({ arrived: 1, signed: 0 });
    expect(patches).toEqual([{ size_bytes: 12_000_000, uploaded_at: now.toISOString(), upload_url: null, upload_url_expires_at: null }]);
  });

  it("gives an upload URL for a requested cover, then records the image", async () => {
    const asked = { uploaded_at: "2027-01-02T10:00:00Z", size_bytes: 1, cover_requested_at: "2027-01-05T09:59:00Z" };
    serve([row(asked)]);
    await expect(runCoverUploadTick(supabase, request, now)).resolves.toEqual({ arrived: 0, signed: 1 });
    expect(mocks.sign).toHaveBeenCalledWith(expect.objectContaining({ method: "PUT", objectName: "jobs/33333333-3333-4333-8333-333333333333/cover.jpg" }));
    mocks.size.mockResolvedValue(250_000);
    await expect(runCoverUploadTick(supabase, request, now)).resolves.toEqual({ arrived: 1, signed: 0 });
    expect(patches).toEqual([
      { cover_upload_url: "https://storage.googleapis.com/put", cover_upload_url_expires_at: "2027-01-05T11:00:00.000Z" },
      { cover_uploaded_at: now.toISOString(), cover_upload_url: null, cover_upload_url_expires_at: null },
    ]);
  });

  it("never records a cover Meta would refuse for its size", async () => {
    serve([row({ cover_requested_at: "2027-01-05T09:59:00Z", cover_upload_url: "https://x", cover_upload_url_expires_at: "2027-01-05T10:30:00Z" })]);
    mocks.size.mockResolvedValue(MAX_COVER_BYTES + 1);
    await expect(runCoverUploadTick(supabase, request, now)).resolves.toEqual({ arrived: 0, signed: 0 });
    expect(patches).toEqual([]);
  });

  it("builds one post per network, scheduled together in the current mode", () => {
    const rows = buildVideoPostRows({
      upload: { id: row().id }, platforms: ["instagram", "facebook"], caption: " Le mur ", hashtags: ["trail"], isAiGenerated: true,
      scheduledAt: new Date("2027-01-05T17:30:00Z"), dryRun: false, createdBy: "admin",
    });
    expect(rows.map((item) => item.platform)).toEqual(["instagram", "facebook"]);
    rows.forEach((item) => expect(item).toMatchObject({ status: "scheduled", scheduled_at: "2027-01-05T17:30:00.000Z", caption: "Le mur", is_ai_generated: true, dry_run: false }));
  });

  it("refuses a text over Instagram's limits or no network", () => {
    const base = { caption: "x", hashtags: [], platforms: ["instagram"], isAiGenerated: true, scheduledAtLocal: null };
    expect(createVideoPostsSchema.safeParse(base).success).toBe(true);
    expect(createVideoPostsSchema.safeParse({ ...base, platforms: [] }).success).toBe(false);
    expect(createVideoPostsSchema.safeParse({ ...base, hashtags: ["aa", "bb", "cc", "dd", "ee", "ff"] }).success).toBe(false);
  });
});
