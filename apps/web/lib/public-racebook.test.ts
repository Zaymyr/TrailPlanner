import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ORGANIZER_MODULES } from "./organizer-modules";
import { getPublicRacebook } from "./public-racebook";
import { PUBLIC_RACES_REVALIDATE_SECONDS } from "./public-races";

const RACE_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const EDITION_ID = "33333333-3333-4333-8333-333333333333";
const race = { id: RACE_ID, eventId: EVENT_ID, editionId: EDITION_ID };
const PUBLICATION_ID = "44444444-4444-4444-8444-444444444444";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const publicRace = {
  id: RACE_ID,
  event_id: EVENT_ID,
  edition_id: EDITION_ID,
  is_live: true,
  racebook_is_live: true,
  racebook_preview_is_visible: true,
  race_events: { is_live: true },
};

const publication = {
  published_at: "2026-09-01T08:00:00.000Z",
  content: {
    schemaVersion: 1,
    raceRow: {
      id: RACE_ID,
      event_id: EVENT_ID,
      edition_id: EDITION_ID,
      name: "Trail public",
      distance_km: 42,
      organizer_details: { schedule: { startTime: "07:00", finishCutoffTime: "15:00" } },
      race_events: {
        organizer_details: {
          mandatoryEquipment: { items: [{ id: "phone", label: "Téléphone chargé", required: true, cold: false, heat: false, note: null }] },
        },
      },
    },
    stationRows: [],
    relayPointRows: [],
    startWaveRows: [{ id: "wave-1", name: "Élites", start_time: "07:00:00", eligibility_type: "all", order_index: 0 }],
    awardRows: [],
    editionServiceRows: [],
    supporterPointRows: [],
    sponsors: [],
    branding: { logoUrl: null, primaryColor: "#2D5016", accentColor: "#3F6F8F" },
    modules: Object.fromEntries(ORGANIZER_MODULES.map((module) => [module.key, true])),
    assets: { gpxStoragePath: null, imageUrls: [] },
  },
};

/** Answers each Supabase REST read by table name. */
function stubSupabase(tables: Record<string, unknown[]>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const table = /\/rest\/v1\/([a-z_]+)\?/.exec(String(input))?.[1] ?? "";
    return jsonResponse(tables[table] ?? []);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("getPublicRacebook", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns the current publication of a public Livret, masked by the edition tier, through cached and tagged reads", async () => {
    const fetchMock = stubSupabase({
      races: [publicRace],
      racebook_publication_states: [{ current_publication_id: PUBLICATION_ID }],
      organizer_edition_entitlements: [{ tier: "essential", status: "active" }],
      organizer_edition_capability_grants: [],
      racebook_publications: [publication],
    });

    const racebook = await getPublicRacebook(race);

    expect(racebook?.gear.required.map((item) => item.label)).toEqual(["Téléphone chargé"]);
    expect(racebook?.maximumDuration).toBe("8 h 00");
    // SAS need the « complete » tier: the published module is masked for an Essential edition.
    expect(racebook?.course.startWaves).toEqual([]);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
    for (const [, init] of fetchMock.mock.calls) {
      const options = init as RequestInit & { next?: { revalidate?: number; tags?: string[] } };
      // A `no-store` read would turn the ISR race page into a dynamic route.
      expect(options.cache).toBeUndefined();
      expect(options.next?.revalidate).toBe(PUBLIC_RACES_REVALIDATE_SECONDS);
      expect(options.next?.tags).toEqual([`public-race:${RACE_ID}`, `public-edition:${race.editionId}`, `public-event:${race.eventId}`]);
    }
  });

  it.each([
    ["the format is not live", { is_live: false }],
    ["the Livret is not live", { racebook_is_live: false }],
    ["the event is not live", { race_events: { is_live: false } }],
    ["the organizer hid the preview", { racebook_preview_is_visible: false }],
    ["the format has no edition", { edition_id: null }],
  ])("returns nothing and never reads the publication when %s", async (_label, override) => {
    const fetchMock = stubSupabase({
      races: [{ ...publicRace, ...override }],
      racebook_publication_states: [{ current_publication_id: PUBLICATION_ID }],
      racebook_publications: [publication],
    });

    await expect(getPublicRacebook(race)).resolves.toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("racebook_publications"))).toBe(false);
  });

  it("returns nothing when the format was never published or the read fails", async () => {
    stubSupabase({ races: [publicRace], racebook_publication_states: [{ current_publication_id: null }] });
    await expect(getPublicRacebook(race)).resolves.toBeNull();

    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ message: "boom" }, 500)));
    await expect(getPublicRacebook(race)).resolves.toBeNull();
  });
});
