import { describe, expect, it, vi } from "vitest";

import { chunkIds, pagedReadParams, readAllRowsById } from "./supabase-paged-read";

describe("paged Supabase read", () => {
  it("orders by id and resumes strictly after the last id", () => {
    expect(pagedReadParams(null, 500)).toBe("order=id.asc&limit=500");
    expect(pagedReadParams("b", 500)).toBe("order=id.asc&limit=500&id=gt.b");
  });

  it("reads until an empty page", async () => {
    const readPage = vi.fn()
      .mockResolvedValueOnce([{ id: "a" }, { id: "b" }])
      .mockResolvedValueOnce([{ id: "c" }])
      .mockResolvedValueOnce([]);

    await expect(readAllRowsById(readPage)).resolves.toEqual([{ id: "a" }, { id: "b" }, { id: "c" }]);
    expect(readPage.mock.calls).toEqual([[null], ["b"], ["c"]]);
  });

  it("fails as a whole when a page fails or does not advance", async () => {
    await expect(readAllRowsById(vi.fn().mockResolvedValueOnce([{ id: "a" }]).mockRejectedValueOnce(new Error("503")))).rejects.toThrow("503");
    await expect(readAllRowsById(async () => [{ id: "a" }])).rejects.toThrow("did not advance");
  });

  it("splits ids", () => {
    expect(chunkIds(["a", "b", "c"], 2)).toEqual([["a", "b"], ["c"]]);
    expect(chunkIds([])).toEqual([]);
  });
});
