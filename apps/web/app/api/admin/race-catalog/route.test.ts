import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../lib/supabase", () => ({
  extractBearerToken: () => "admin-token",
  fetchSupabaseUser: async () => ({ id: "00000000-0000-4000-8000-000000000001" }),
  getSupabaseAnonConfig: () => ({ supabaseUrl: "https://supabase.example", supabaseAnonKey: "anon-key" }),
  getSupabaseServiceConfig: () => ({
    supabaseUrl: "https://supabase.example",
    supabaseServiceRoleKey: "service-key",
  }),
  isAdminUser: () => true,
}));

import { GET } from "./route";

const id = (index: number) => `11111111-1111-4111-8111-${String(index).padStart(12, "0")}`;
const race = (index: number, name: string) => ({
  id: id(index), name, distance_km: 20, elevation_gain_m: null, is_live: true, slug: `race-${index}`,
});
const event = (index: number, name: string) => ({ id: id(index), name });

/** One row per page, so every table needs several requests. */
const stubTables = (tables: Record<string, Array<{ id: string }>>, failAfter?: string) => {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async (url: string) => {
    const { pathname, searchParams } = new URL(url);
    const after = searchParams.get("id")?.slice(3) ?? "";
    if (failAfter && after === failAfter) return new Response("upstream", { status: 503 });
    const rows = tables[pathname.split("/").at(-1) as string] ?? [];
    return Response.json(rows.filter((row) => row.id > after).slice(0, 1));
  }));
};

const get = () => GET(new NextRequest("http://localhost/api/admin/race-catalog", {
  headers: { authorization: "Bearer admin-token" },
}));

describe("GET /api/admin/race-catalog", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns every page of races and events sorted by name", async () => {
    stubTables({
      races: [race(1, "Zegama"), race(2, "Écotrail"), race(3, "Annecy")],
      race_events: [event(1, "UT4M"), event(2, "La 6000D")],
    });

    const response = await get();
    const body = await response.json() as { races: Array<{ name: string }>; events: Array<{ name: string }> };

    expect(response.status).toBe(200);
    expect(body.races.map((row) => row.name)).toEqual(["Annecy", "Écotrail", "Zegama"]);
    expect(body.events.map((row) => row.name)).toEqual(["La 6000D", "UT4M"]);
  });

  it("answers 502 instead of a partial catalogue when a later page fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    stubTables({ races: [race(1, "Zegama"), race(2, "Annecy")], race_events: [] }, id(1));

    expect((await get()).status).toBe(502);
  });
});
