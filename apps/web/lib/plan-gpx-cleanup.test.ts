import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanOrphanPlanGpx } from "./plan-gpx-cleanup";

const supabase = { supabaseUrl: "https://db.test", supabaseServiceRoleKey: "service" };

describe("cleanOrphanPlanGpx", () => {
  const fetchMock = vi.fn();
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("deletes exactly the files named by the database, in the plan bucket only", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([{ storage_path: "u/1.gpx", size_bytes: 10 }, { storage_path: "u/2.gpx", size_bytes: "5" }]))
      .mockResolvedValueOnce(Response.json([]));
    await expect(cleanOrphanPlanGpx(supabase)).resolves.toEqual({ deleted: 2, freedBytes: 15 });
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toBe("https://db.test/storage/v1/object/plan-gpx");
    expect(init.method).toBe("DELETE");
    expect(JSON.parse(init.body)).toEqual({ prefixes: ["u/1.gpx", "u/2.gpx"] });
  });

  it("never calls Storage without a file to delete", async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]));
    await expect(cleanOrphanPlanGpx(supabase)).resolves.toEqual({ deleted: 0, freedBytes: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("deletes nothing when the list cannot be read", async () => {
    fetchMock.mockResolvedValueOnce(new Response("down", { status: 500 }));
    await expect(cleanOrphanPlanGpx(supabase)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails when Storage refuses, so that the next run tries again", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([{ storage_path: "u/1.gpx", size_bytes: 10 }]))
      .mockResolvedValueOnce(new Response("down", { status: 503 }));
    await expect(cleanOrphanPlanGpx(supabase)).rejects.toThrow("503");
  });
});
