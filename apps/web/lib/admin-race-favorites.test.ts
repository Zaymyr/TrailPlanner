import { describe, expect, it } from "vitest";

import { summarizeRaceFavorites, type RaceFavoriteRow } from "./admin-race-favorites";

const now = new Date("2026-12-17T12:00:00.000Z");
const row = (eventId: string, userId: string, createdAt: string, name: string | null = eventId): RaceFavoriteRow => ({
  event_id: eventId,
  user_id: userId,
  created_at: createdAt,
  race_events: name ? { name, race_date: "2027-05-01", slug: name.toLowerCase() } : null,
});

describe("summarizeRaceFavorites", () => {
  it("ranks events by favorites and counts the last 30 days", () => {
    const summary = summarizeRaceFavorites([
      row("a", "u1", "2026-09-01T00:00:00.000Z", "Bibracte"),
      row("a", "u2", "2026-09-02T00:00:00.000Z", "Bibracte"),
      row("b", "u1", "2026-12-10T00:00:00.000Z", "Rois Maudits"),
      row("c", "u3", "2026-12-12T00:00:00.000Z", null),
    ], now);

    expect(summary.totals).toEqual({ favorites: 4, users: 3, events: 3, recentFavorites: 2 });
    expect(summary.top.map((entry) => [entry.name, entry.favorites, entry.recentFavorites])).toEqual([
      ["Bibracte", 2, 0],
      ["Course supprimée", 1, 1],
      ["Rois Maudits", 1, 1],
    ]);
  });

  it("keeps only the requested number of events", () => {
    const rows = Array.from({ length: 5 }, (_, index) => row(`e${index}`, `u${index}`, "2026-12-01T00:00:00.000Z"));
    expect(summarizeRaceFavorites(rows, now, 2).top).toHaveLength(2);
  });
});
