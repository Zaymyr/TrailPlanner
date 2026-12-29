import { describe, expect, it, vi } from "vitest";

import { mergeGuestRaceResults, mergeGuestSeasonRaces } from "./guest-merge";

const buildClient = (rows: Record<string, unknown>[]) => {
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const not = vi.fn().mockResolvedValue({ data: rows, error: null });
  const eq = vi.fn(() => ({ not }));
  const is = vi.fn().mockResolvedValue({ error: null });
  const moveEq = vi.fn(() => ({ is }));
  const update = vi.fn(() => ({ eq: moveEq }));
  const from = vi.fn(() => ({ select: () => ({ eq }), update, upsert }));
  return { client: { from } as never, eq, from, is, moveEq, not, update, upsert };
};

describe("mergeGuestRaceResults", () => {
  it("copies the guest answers without replacing those of the account", async () => {
    const { client, eq, from, upsert } = buildClient([{ race_id: "race-1", status: "finished", finish_minutes: 600 }]);
    await mergeGuestRaceResults(client, "guest", "account");
    expect(from).toHaveBeenCalledWith("race_results");
    expect(eq).toHaveBeenCalledWith("user_id", "guest");
    expect(upsert).toHaveBeenCalledWith(
      [{ race_id: "race-1", status: "finished", finish_minutes: 600, user_id: "account" }],
      { onConflict: "user_id,race_id", ignoreDuplicates: true }
    );
  });

  it("moves the results of deleted races, which have no race to conflict on", async () => {
    const { client, is, moveEq, not, update, upsert } = buildClient([]);
    await mergeGuestRaceResults(client, "guest", "account");
    expect(update).toHaveBeenCalledWith({ user_id: "account" });
    expect(moveEq).toHaveBeenCalledWith("user_id", "guest");
    expect(is).toHaveBeenCalledWith("race_id", null);
    expect(not).toHaveBeenCalledWith("race_id", "is", null);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("copies nothing for a guest without results", async () => {
    const { client, upsert } = buildClient([]);
    await mergeGuestRaceResults(client, "guest", "account");
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe("mergeGuestSeasonRaces", () => {
  const buildSeasonClient = (keptRaceIds: string[]) => {
    const not = vi.fn().mockResolvedValue({ data: keptRaceIds.map((race_id) => ({ race_id })), error: null });
    const inRaces = vi.fn().mockResolvedValue({ error: null });
    const remove = vi.fn(() => ({ eq: () => ({ in: inRaces }) }));
    const moveEq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq: moveEq }));
    const from = vi.fn(() => ({ select: () => ({ eq: () => ({ not }) }), delete: remove, update }));
    return { client: { from } as never, inRaces, moveEq, remove, update };
  };

  it("keeps the account row of a race planned twice, then moves the rest", async () => {
    const { client, inRaces, moveEq, update } = buildSeasonClient(["race-1"]);
    await mergeGuestSeasonRaces(client, "guest", "account");
    expect(inRaces).toHaveBeenCalledWith("race_id", ["race-1"]);
    expect(update).toHaveBeenCalledWith({ user_id: "account" });
    expect(moveEq).toHaveBeenCalledWith("user_id", "guest");
  });

  it("deletes nothing when the account has no season", async () => {
    const { client, remove, update } = buildSeasonClient([]);
    await mergeGuestSeasonRaces(client, "guest", "account");
    expect(remove).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });
});
