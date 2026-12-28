import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ unstableCache: vi.fn((load: () => Promise<unknown>, _keys: string[], _options: unknown) => load) }));
vi.mock("next/cache", () => ({ unstable_cache: mocks.unstableCache }));

import { clearAdminSharedReads, shareAcrossInstances, shareInMemory } from "./admin-shared-read";

describe("admin shared reads", () => {
  beforeEach(() => {
    clearAdminSharedReads();
    mocks.unstableCache.mockClear();
  });

  it("runs concurrent and close calls once, then reads again after the delay", async () => {
    const load = vi.fn(async () => "value");
    await Promise.all([shareInMemory("a", 1_000, load, 0), shareInMemory("a", 1_000, load, 0)]);
    await shareInMemory("a", 1_000, load, 999);
    expect(load).toHaveBeenCalledTimes(1);
    await shareInMemory("a", 1_000, load, 1_000);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps keys apart and never keeps a failure", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValue("ok");
    await expect(shareInMemory("a", 1_000, load, 0)).rejects.toThrow("timeout");
    await expect(shareInMemory("a", 1_000, load, 1)).resolves.toBe("ok");
    await expect(shareInMemory("b", 1_000, async () => "other", 1)).resolves.toBe("other");
  });

  it("puts the time slot in the shared key, so an old value is never served", async () => {
    await shareAcrossInstances("health", 60_000, async () => 1, 0);
    await shareAcrossInstances("health", 60_000, async () => 2, 86_400_000);
    expect(mocks.unstableCache.mock.calls.map(([, keys]) => keys)).toEqual([
      ["admin-shared-read", "health", "0"],
      ["admin-shared-read", "health", "1440"],
    ]);
  });
});
