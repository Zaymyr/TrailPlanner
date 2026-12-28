import { afterEach, describe, expect, it, vi } from "vitest";

import { hasPublicCatalogChanged, readPublicCatalogState } from "./public-catalog-state";

const config = { supabaseUrl: "https://example.supabase.co", supabaseServiceRoleKey: "service-key" };
const eventRow = (races: unknown[], name = "Festival des Cimes") => [{ id: "event-1", name, race_event_editions: [], races }];
const respond = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

describe("public catalogue state of an event", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is unchanged when the lists show the same rows", async () => {
    respond(eventRow([{ id: "race-1", name: "42 km" }]));
    const before = await readPublicCatalogState(config, "event-1");
    expect(await hasPublicCatalogChanged(config, "event-1", before)).toBe(false);
  });

  it("changes on a rename and on a publication", async () => {
    respond(eventRow([{ id: "race-1", name: "42 km" }]));
    const before = await readPublicCatalogState(config, "event-1");
    respond(eventRow([{ id: "race-1", name: "45 km" }]));
    expect(await hasPublicCatalogChanged(config, "event-1", before)).toBe(true);

    respond(eventRow([]));
    const hidden = await readPublicCatalogState(config, "event-1");
    respond(eventRow([{ id: "race-1", name: "42 km" }]));
    expect(await hasPublicCatalogChanged(config, "event-1", hidden)).toBe(true);
  });

  it("ignores edits of an event that has no public format", async () => {
    respond(eventRow([]));
    const before = await readPublicCatalogState(config, "event-1");
    respond(eventRow([], "Nouveau nom"));
    expect(await hasPublicCatalogChanged(config, "event-1", before)).toBe(false);
  });

  it("counts as changed whenever a read fails", async () => {
    respond({}, 500);
    const failed = await readPublicCatalogState(config, "event-1");
    expect(failed).toBeNull();
    respond(eventRow([]));
    expect(await hasPublicCatalogChanged(config, "event-1", failed)).toBe(true);

    const before = await readPublicCatalogState(config, "event-1");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    expect(await hasPublicCatalogChanged(config, "event-1", before)).toBe(true);
    expect(await readPublicCatalogState(config, null)).toBeNull();
  });
});
