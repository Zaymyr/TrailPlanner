import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadEditionPublicationStates } from "./racebook-publications";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const config = { supabaseUrl: "https://supabase.test", supabaseServiceRoleKey: "service" } as Parameters<typeof loadEditionPublicationStates>[0];
const state = (n: number, draft: number, published: number | null) => ({
  race_id: uuid(n), event_id: uuid(90), edition_id: uuid(91), draft_revision: draft,
  current_publication_id: published === null ? null : uuid(n + 50), published_source_revision: published, last_published_at: null,
});

let states: ReturnType<typeof state>[];
let urls: string[];

describe("loadEditionPublicationStates", () => {
  beforeEach(() => {
    urls = [];
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      urls.push(input);
      if (input.includes("racebook_publication_states")) return new Response(JSON.stringify(states));
      if (input.includes("racebook_publications?")) {
        return new Response(JSON.stringify(states.filter((item) => item.current_publication_id).map((item) => ({
          id: item.current_publication_id, version: 2, published_at: "2027-01-01", content_hash: "0123456789abcdef",
        }))));
      }
      return new Response("down", { status: 500 });
    }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("covers up-to-date and never published formats with two reads and no snapshot", async () => {
    states = [state(1, 4, 4), state(2, 7, null), state(3, 1, 1)];
    const result = await loadEditionPublicationStates(config, uuid(91));
    expect(result.map((item) => [item.raceId, item.hasUnpublishedChanges, item.currentVersion])).toEqual([
      [uuid(1), false, 2], [uuid(2), true, null], [uuid(3), false, 2],
    ]);
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("select=id,version,published_at,content_hash");
  });

  it("falls back to the revision when a draft cannot be built, without hiding the other formats", async () => {
    states = [state(1, 5, 4), state(2, 3, 3)];
    const result = await loadEditionPublicationStates(config, uuid(91));
    expect(result.map((item) => item.hasUnpublishedChanges)).toEqual([true, false]);
  });
});
