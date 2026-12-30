import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getPublicRaceRegistrationUrl,
  getPublicRaces,
  PUBLIC_RACES_REVALIDATE_SECONDS,
  PublicRacesUnavailableError,
  resolvePublicRaceSlug,
  type PublicRace,
} from "./public-races";

const race = {
  id: "11111111-1111-4111-8111-111111111111",
  event_id: null,
  edition_id: null,
  slug: "trail-canonique",
  name: "Trail canonique",
  race_date: "2026-09-12",
  location_text: "Annecy",
  location: null,
  distance_km: 42,
  elevation_gain_m: 2100,
  thumbnail_url: null,
  external_site_url: null,
};

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

/** One-page table: the read after the last id is empty, as PostgREST answers it. */
const singlePage = (url: string, rows: unknown[]) => jsonResponse(url.includes("id=gt.") ? [] : rows);

/** PostgREST behaviour that matters here: id order, `id=gt.`, `limit`, `id=in.()` and the server row cap. */
const postgrest = (tables: Record<string, Array<{ id: string }>>, maxRows = 1_000) =>
  vi.fn().mockImplementation((url: string) => {
    const { pathname, searchParams } = new URL(url);
    const table = pathname.split("/").at(-1) as string;
    const after = searchParams.getAll("id").find((value) => value.startsWith("gt."))?.slice(3);
    const only = searchParams.getAll("id").find((value) => value.startsWith("in."))?.slice(4, -1).split(",");
    const rows = [...(tables[table] ?? [])]
      .sort((left, right) => (left.id < right.id ? -1 : 1))
      .filter((row) => (!after || row.id > after) && (!only || only.includes(row.id)));
    return jsonResponse(rows.slice(0, Math.min(Number(searchParams.get("limit") ?? Infinity), maxRows)));
  });

const uuid = (prefix: string, index: number) => `${prefix}-0000-4000-8000-${String(index).padStart(12, "0")}`;

describe("public race slug resolution", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("excludes catalog formats whose parent event is not live", async () => {
    const visibleEventId = "22222222-2222-4222-8222-222222222222";
    const hiddenEventId = "33333333-3333-4333-8333-333333333333";
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("race_events?")) {
        return singlePage(url, [
          {
            id: visibleEventId,
            slug: "evenement-public",
            name: "Événement public",
            location: "Annecy",
            location_city: "Annecy",
            location_department: "Haute-Savoie",
            location_region: "Auvergne-Rhône-Alpes",
            location_country: "France",
            location_latitude: 45.9024,
            location_longitude: 6.1264,
            race_date: "2026-09-12",
            thumbnail_url: "https://images.example/event.png",
            website_url: "https://event.example/",
          },
        ]);
      }

      return singlePage(url, [
        race,
        { ...race, id: "44444444-4444-4444-8444-444444444444", slug: "visible", event_id: visibleEventId },
        { ...race, id: "55555555-5555-4555-8555-555555555555", slug: "cache", event_id: hiddenEventId },
      ]);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicRaces()).resolves.toEqual([
      expect.objectContaining({ slug: race.slug, editionId: null, raceThumbnailUrl: null, eventThumbnailUrl: null, latitude: null, longitude: null }),
      expect.objectContaining({
        slug: "visible",
        eventName: "Événement public",
        raceThumbnailUrl: null,
        eventThumbnailUrl: "https://images.example/event.png",
        thumbnailUrl: "https://images.example/event.png",
        locationCity: "Annecy",
        locationDepartment: "Haute-Savoie",
        locationRegion: "Auvergne-Rhône-Alpes",
        locationCountry: "France",
        latitude: 45.9024,
        longitude: 6.1264,
        eventWebsiteUrl: "https://event.example/",
        searchTerms: ["Annecy", "Haute-Savoie", "Auvergne-Rhône-Alpes", "France"],
      }),
    ]);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("web_catalog_is_live=eq.true");
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("race_event_editions?"))).toBe(false);
  });

  it("keeps web courses when their edition is hidden from the mobile catalogue", async () => {
    const eventId = "22222222-2222-4222-8222-222222222222";
    const hiddenEditionId = "44444444-4444-4444-8444-444444444444";
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("race_event_editions?")) {
        return jsonResponse([{ id: hiddenEditionId, slug: "festival-public-2026", updated_at: null }]);
      }
      if (url.includes("race_events?")) {
        return singlePage(url, [{
          id: eventId,
          slug: "festival-public",
          name: "Festival public",
          location: "Annecy",
          race_date: "2026-09-12",
          thumbnail_url: null,
          website_url: null,
        }]);
      }
      return singlePage(url, [
        { ...race, id: "55555555-5555-4555-8555-555555555555", event_id: eventId, edition_id: hiddenEditionId, slug: "edition-cachee" },
      ]);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicRaces()).resolves.toEqual([
      expect.objectContaining({
        slug: "edition-cachee",
        editionId: hiddenEditionId,
        eventEditionSlug: "festival-public-2026",
      }),
    ]);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("web_catalog_is_live=eq.true");
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({
      next: { revalidate: PUBLIC_RACES_REVALIDATE_SECONDS, tags: ["public-races"] },
    }));
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual(expect.objectContaining({ apikey: "service-key" }));
  });

  it("keeps a canonical web race without consulting mobile edition visibility", async () => {
    const eventRace = {
      ...race,
      event_id: "22222222-2222-4222-8222-222222222222",
      edition_id: "33333333-3333-4333-8333-333333333333",
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse([eventRace]))
      .mockResolvedValueOnce(jsonResponse([{
        id: eventRace.event_id,
        name: "Festival public",
        location: "Annecy",
        race_date: "2026-09-12",
        thumbnail_url: null,
        website_url: null,
      }]))
      .mockResolvedValueOnce(jsonResponse([{
        id: eventRace.edition_id,
        slug: "festival-public-2026",
        updated_at: null,
      }]))
      .mockResolvedValueOnce(jsonResponse([{ id: eventRace.event_id, slug: "festival-public" }]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolvePublicRaceSlug(eventRace.slug)).resolves.toEqual({
      race: expect.objectContaining({ slug: eventRace.slug, eventEditionSlug: "festival-public-2026", eventSlug: "festival-public" }),
      shouldRedirect: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[2]?.[0]).toContain("race_event_editions?");
    expect(fetchMock.mock.calls[3]?.[0]).toContain("race_events?select=id,slug&");
  });

  it("keeps the catalog when the event slug column is not deployed yet", async () => {
    const eventId = "22222222-2222-4222-8222-222222222222";
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("race_events?select=id,slug&")) return new Response("column race_events.slug does not exist", { status: 400 });
      if (url.includes("race_events?")) {
        return singlePage(url, [{
          id: eventId,
          name: "Festival public",
          location: "Rennes",
          location_region: "Bretagne",
          location_region_code: "53",
          location_country: "France",
          location_country_code: "FR",
          race_date: "2026-09-12",
          thumbnail_url: null,
          website_url: null,
        }]);
      }
      return singlePage(url, [{ ...race, id: "66666666-6666-4666-8666-666666666666", event_id: eventId, slug: "trail-breton" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicRaces()).resolves.toEqual([
      expect.objectContaining({ slug: "trail-breton", eventSlug: null, regionSlug: "bretagne" }),
    ]);
  });

  it("keeps a canonical public slug without consulting redirects", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([race]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolvePublicRaceSlug(race.slug)).resolves.toEqual({
      race: expect.objectContaining({ slug: race.slug }),
      shouldRedirect: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("slug=eq.trail-canonique");
  });

  it("announces a route only when a GPX is stored, and shows the canonical place", async () => {
    const id = (index: number) => uuid("44444444", index);
    vi.stubGlobal("fetch", postgrest({
      races: [
        { ...race, id: id(1), slug: "with-gpx", location: "Haute-Savoie", gpx_storage_path: "catalog/a.gpx" },
        { ...race, id: id(2), slug: "legacy-path-only", gpx_storage_path: null, gpx_path: "organizer/invented.gpx" },
      ] as Array<{ id: string }>,
    }));
    const races = await getPublicRaces();
    expect(races.map(({ slug, hasRoute, location }) => ({ slug, hasRoute, location })).sort((a, b) => a.slug.localeCompare(b.slug))).toEqual([
      { slug: "legacy-path-only", hasRoute: false, location: "Annecy" },
      { slug: "with-gpx", hasRoute: true, location: "Annecy" },
    ]);
  });

  it("resolves an old slug to its canonical web-public race", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([{ race_id: race.id }]))
      .mockResolvedValueOnce(jsonResponse([race]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolvePublicRaceSlug("ancien-trail")).resolves.toEqual({
      race: expect.objectContaining({ id: race.id, slug: race.slug }),
      shouldRedirect: true,
    });
    expect(fetchMock.mock.calls[1]?.[0]).toContain("race_slug_redirects?select=race_id&old_slug=eq.ancien-trail");
    expect(fetchMock.mock.calls[2]?.[0]).toContain(`id=eq.${race.id}&web_catalog_is_live=eq.true&is_public=eq.true`);
  });

  it("fails instead of answering not-found when Supabase is unreachable", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolvePublicRaceSlug(race.slug)).rejects.toBeInstanceOf(PublicRacesUnavailableError);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("fails instead of answering not-found when Supabase answers 5xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("upstream", { status: 503 })));

    await expect(resolvePublicRaceSlug(race.slug)).rejects.toBeInstanceOf(PublicRacesUnavailableError);
  });

  it("fails the whole catalog read when Supabase is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    await expect(getPublicRaces()).rejects.toBeInstanceOf(PublicRacesUnavailableError);
  });

  describe("beyond the PostgREST row cap", () => {
    const total = 1_626;
    const lateEventId = uuid("eeeeeeee", 1);
    const lateEditionId = uuid("dddddddd", 1);
    // Ids run against the dates: the last races read are the first ones to run.
    const manyRaces = Array.from({ length: total }, (_, index) => ({
      ...race,
      id: uuid("aaaaaaaa", total - index),
      slug: `trail-${index}`,
      name: `Trail ${index}`,
      race_date: new Date(Date.UTC(2023, 0, 1 + index)).toISOString().slice(0, 10),
      event_id: index >= total - 5 ? lateEventId : null,
      edition_id: index >= total - 5 ? lateEditionId : null,
    }));
    const tables = {
      races: manyRaces,
      race_events: [{
        id: lateEventId, slug: "marathon-du-mont-blanc", name: "Marathon du Mont-Blanc", location: "Chamonix",
        race_date: null, thumbnail_url: null, website_url: null,
      }],
      race_event_editions: [{ id: lateEditionId, slug: "marathon-du-mont-blanc-2027", updated_at: null }],
    };

    it("returns every race once, in date order, including an event entirely past the cap", async () => {
      vi.stubGlobal("fetch", postgrest(tables));

      const races = await getPublicRaces();

      expect(races.map((item) => item.slug)).toEqual(manyRaces.map((item) => item.slug));
      expect(races.filter((item) => item.eventSlug === "marathon-du-mont-blanc")).toHaveLength(5);
      expect(races.at(-1)?.eventEditionSlug).toBe("marathon-du-mont-blanc-2027");
    });

    it("does not stop on a short page when the server cap is lower than the page size", async () => {
      vi.stubGlobal("fetch", postgrest(tables, 100));

      await expect(getPublicRaces()).resolves.toHaveLength(total);
    });

    it("lists undated races last and keeps races sharing a date and a name", async () => {
      const twins = [3, 1, 2].map((index) => ({ ...race, id: uuid("bbbbbbbb", index), slug: `twin-${index}` }));
      const undated = { ...race, id: uuid("00000000", 1), slug: "undated", race_date: null };
      vi.stubGlobal("fetch", postgrest({ races: [undated, ...twins] }));

      expect((await getPublicRaces()).map((item) => item.slug)).toEqual(["twin-1", "twin-2", "twin-3", "undated"]);
    });

    it("never returns a partial catalog when a later page fails", async () => {
      const server = postgrest(tables);
      vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) =>
        url.includes("/races?") && url.includes("id=gt.") ? new Response("upstream", { status: 503 }) : server(url)));

      await expect(getPublicRaces()).rejects.toBeInstanceOf(PublicRacesUnavailableError);
    });

    it("reads editions in short id lists", async () => {
      const editions = Array.from({ length: 250 }, (_, index) => ({ id: uuid("dddddddd", index), slug: `edition-${index}`, updated_at: null }));
      const fetchMock = postgrest({
        ...tables,
        races: editions.map((edition, index) => ({ ...race, id: uuid("aaaaaaaa", index), slug: `trail-${index}`, event_id: lateEventId, edition_id: edition.id })),
        race_event_editions: editions,
      });
      vi.stubGlobal("fetch", fetchMock);

      const races = await getPublicRaces();

      expect(races.every((item) => item.eventEditionSlug)).toBe(true);
      expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("race_event_editions?"))).toHaveLength(3);
    });
  });

  it("preserves not-found behavior when the mapped race is no longer public", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([{ race_id: race.id }]))
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolvePublicRaceSlug("ancien-trail")).resolves.toBeNull();
  });

  it("rejects a mapped format whose parent event is not live", async () => {
    const eventRace = { ...race, event_id: "22222222-2222-4222-8222-222222222222" };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([{ race_id: race.id }]))
      .mockResolvedValueOnce(jsonResponse([eventRace]))
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resolvePublicRaceSlug("ancien-trail")).resolves.toBeNull();
    expect(fetchMock.mock.calls[3]?.[0]).toContain("race_events?");
    expect(fetchMock.mock.calls[3]?.[0]).toContain("is_live=eq.true");
  });

  it("uses the event website for registration and rejects unsafe or missing links", () => {
    const publicRace = {
      eventWebsiteUrl: "https://event.example/",
      externalSiteUrl: "https://event.example/format",
    } as PublicRace;

    expect(getPublicRaceRegistrationUrl(publicRace)).toBe("https://event.example/");
    expect(getPublicRaceRegistrationUrl({ ...publicRace, eventWebsiteUrl: "javascript:alert(1)" })).toBe(
      "https://event.example/format",
    );
    expect(getPublicRaceRegistrationUrl({ ...publicRace, eventWebsiteUrl: null, externalSiteUrl: null })).toBeNull();
  });
});
