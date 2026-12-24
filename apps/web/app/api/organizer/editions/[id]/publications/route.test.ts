import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ loadStates: vi.fn(), requireEventOrganizer: vi.fn(), requireOrganizerAuth: vi.fn() }));

vi.mock("../../../../../../lib/organizer", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requireOrganizerAuth: mocks.requireOrganizerAuth,
  requireEventOrganizer: mocks.requireEventOrganizer,
}));
vi.mock("../../../../../../lib/racebook-publications", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadEditionPublicationStates: mocks.loadStates,
}));

import { GET } from "./route";

const editionId = "00000000-0000-4000-8000-000000000001";
const eventId = "00000000-0000-4000-8000-000000000002";
const get = (id = editionId) => GET(new NextRequest(`http://localhost/api/organizer/editions/${id}/publications`), { params: { id } });

describe("GET /api/organizer/editions/[id]/publications", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.requireOrganizerAuth.mockResolvedValue({
      user: { id: "user" },
      serviceConfig: { supabaseUrl: "https://supabase.test", supabaseServiceRoleKey: "service" },
    });
    mocks.requireEventOrganizer.mockResolvedValue(true);
    mocks.loadStates.mockReset().mockResolvedValue([{ raceId: "race", hasUnpublishedChanges: true }]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([{ id: editionId, event_id: eventId }]))));
  });

  it("returns the state of every format to an organizer of the event", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ states: [{ raceId: "race", hasUnpublishedChanges: true }] });
    expect(mocks.requireEventOrganizer).toHaveBeenCalledWith(expect.anything(), { id: "user" }, eventId);
  });

  it("reads nothing for someone who does not organize the event", async () => {
    mocks.requireEventOrganizer.mockResolvedValue({ error: NextResponse.json({}, { status: 403 }) });
    expect((await get()).status).toBe(403);
    expect(mocks.loadStates).not.toHaveBeenCalled();
  });

  it("rejects an invalid or unknown edition", async () => {
    expect((await get("nope")).status).toBe(400);
    vi.mocked(fetch).mockResolvedValueOnce(new Response("[]"));
    expect((await get()).status).toBe(404);
  });

  it("answers 502 when the states cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.loadStates.mockRejectedValue(new Error("down"));
    expect((await get()).status).toBe(502);
  });
});
