import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, POST } from "./route";

const auth = vi.hoisted(() => ({ requireAdminAuth: vi.fn() }));
vi.mock("../../../../../lib/organizer", async () => ({
  ...(await vi.importActual<typeof import("../../../../../lib/organizer")>("../../../../../lib/organizer")),
  requireAdminAuth: auth.requireAdminAuth,
}));
vi.mock("../../../../../lib/admin-audit-log", () => ({ withAdminAudit: (handler: unknown) => handler, auditBody: () => ({}) }));

const EVENT = "22222222-2222-4222-8222-222222222222";
const admin = () => auth.requireAdminAuth.mockResolvedValue({
  user: { id: "admin" }, serviceConfig: { supabaseUrl: "https://example.supabase.co", supabaseServiceRoleKey: "service" },
});
const post = (body: unknown) => POST(new NextRequest("http://localhost/api/admin/race-requests/link", { method: "POST", body: JSON.stringify(body) }));
const answer = (body: unknown, status = 200) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("/api/admin/race-requests/link", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("refuses anyone but an admin", async () => {
    auth.requireAdminAuth.mockResolvedValue({ error: new Response(null, { status: 403 }) });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await post({ requestId: 4, eventId: EVENT })).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("links the request through the atomic function", async () => {
    admin();
    const fetchMock = answer("linked_without_distance");
    vi.stubGlobal("fetch", fetchMock);
    const response = await post({ requestId: 4, eventId: EVENT });
    expect(await response.json()).toEqual({ outcome: "linked_without_distance" });
    expect(String(fetchMock.mock.calls[0][0])).toContain("/rpc/link_season_race_request");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ p_request_id: 4, p_event_id: EVENT });
  });

  it("explains a hidden event and a race the runner removed", async () => {
    admin();
    vi.stubGlobal("fetch", answer({ code: "P0002" }, 400));
    expect((await post({ requestId: 4, eventId: EVENT })).status).toBe(409);
    vi.stubGlobal("fetch", answer("no_season_race"));
    expect((await post({ requestId: 4, eventId: EVENT })).status).toBe(409);
  });

  it("never lets a search change the filter", async () => {
    admin();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ race_name: "Écureuils", location: "Gap", requested_date: "2027-05-01" }])))
      .mockResolvedValueOnce(new Response("[]"));
    vi.stubGlobal("fetch", fetchMock);
    const search = encodeURIComponent("lac),is_live.eq.false,(name.ilike.*");
    expect((await GET(new NextRequest(`http://localhost/api/admin/race-requests/link?requestId=4&search=${search}`))).status).toBe(200);
    const url = new URL(String(fetchMock.mock.calls[1][0]));
    expect(url.searchParams.get("or")).toMatch(/^\(name\.ilike\.\*[^(),]*\*\)$/);
    expect(url.searchParams.get("is_live")).toBe("eq.true");
  });
});
