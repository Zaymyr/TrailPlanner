import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const mocks = vi.hoisted(() => ({ gate: vi.fn() }));

vi.mock("../../../../lib/video-render-api", async () => {
  const actual = await vi.importActual<typeof import("../../../../lib/video-render-api")>("../../../../lib/video-render-api");
  return { ...actual, authorizeVideoAdmin: mocks.gate };
});

const supabase = { supabaseUrl: "https://db.example", supabaseServiceRoleKey: "service-key" };
const request = () => new Request("http://localhost/api/admin/race-favorites", { headers: { authorization: "Bearer admin" } });
const favorite = (eventId: string, userId: string, name: string) => ({
  event_id: eventId,
  user_id: userId,
  created_at: new Date().toISOString(),
  race_events: { name, race_date: "2027-05-01", slug: null },
});

describe("GET /api/admin/race-favorites", () => {
  beforeEach(() => {
    mocks.gate.mockResolvedValue({ ok: true, value: { userId: "admin-user", supabase } });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([
      favorite("a", "u1", "Bibracte"),
      favorite("a", "u2", "Bibracte"),
      favorite("b", "u1", "Rois Maudits"),
    ])));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("returns the ranked events with the service role", async () => {
    const response = await GET(request());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.totals).toEqual({ favorites: 3, users: 2, events: 2, recentFavorites: 3 });
    expect(payload.top[0]).toMatchObject({ eventId: "a", name: "Bibracte", favorites: 2 });
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(String(url)).toContain("user_favorite_race_events?select=");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer service-key");
  });

  it("refuses non-admins", async () => {
    mocks.gate.mockResolvedValue({ ok: false, response: NextResponse.json({ message: "Not authorized." }, { status: 403 }) });
    const response = await GET(request());
    expect(response.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers 502 when Supabase fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("boom", { status: 500 }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await GET(request());
    expect(response.status).toBe(502);
    errors.mockRestore();
  });
});
