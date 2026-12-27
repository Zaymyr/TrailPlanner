import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getPublicRaces } = vi.hoisted(() => ({ getPublicRaces: vi.fn() }));

vi.mock("../../../../lib/public-races", () => ({ getPublicRaces }));

import { GET } from "./route";

const race = {
  id: "11111111-1111-4111-8111-111111111111",
  eventId: null,
  slug: "trail-test",
  name: "Trail test",
  eventName: null,
  date: null,
  location: "Annecy",
  searchTerms: [],
  distanceKm: 20,
  elevationGainM: 1000,
  externalSiteUrl: "https://example.com",
};

const get = (query: string) =>
  GET(new NextRequest(`http://localhost/api/race-estimate/races${query}`, { headers: { "x-forwarded-for": "198.51.100.7" } }));

describe("GET /api/race-estimate/races", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getPublicRaces.mockResolvedValue([race]);
  });

  it("returns only the fields a tool needs", async () => {
    const response = await get("?q=annecy");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      total: 1,
      races: [
        { id: race.id, slug: "trail-test", name: "Trail test", eventName: null, date: null, distanceKm: 20, elevationGainM: 1000 },
      ],
    });
  });

  it("lists the races without a text, and filters from the first letter", async () => {
    expect((await (await get("")).json()).races).toHaveLength(1);
    expect((await (await get("?q=a")).json()).races).toHaveLength(1);
    expect((await (await get("?q=z")).json()).races).toHaveLength(0);
  });

  it("reads the next page from an offset", async () => {
    expect(await (await get("?offset=1")).json()).toEqual({ total: 1, races: [] });
  });

  it("rejects a text too long and an invalid offset", async () => {
    expect((await get(`?q=${"a".repeat(81)}`)).status).toBe(400);
    expect((await get("?offset=-1")).status).toBe(400);
    expect(getPublicRaces).not.toHaveBeenCalled();
  });

  it("answers 503 when the catalogue is unavailable", async () => {
    getPublicRaces.mockRejectedValue(new Error("down"));
    expect((await get("?q=trail")).status).toBe(503);
  });
});
