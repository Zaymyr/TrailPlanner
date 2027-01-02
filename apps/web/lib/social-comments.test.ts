import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCommentsClient, LOST_REPLY_MESSAGE, runCommentsTick } from "./social-comments";

const credentials = { accessToken: "SYSTEM", igUserId: "1784", pageId: "1064" };
const supabase = { supabaseUrl: "https://db", supabaseServiceRoleKey: "s" };
const now = new Date("2027-01-06T10:00:00Z");
const ROW = { id: "11111111-1111-4111-8111-111111111111", platform: "instagram", external_id: "c1", parent_external_id: null, reply_text: "Merci !" };

const instagram = { data: [{ id: "m1", username: "pace_your.self", caption: "Le mur", permalink: "https://www.instagram.com/reel/a/", comments: { data: [
  { id: "c1", text: "Super", username: "coureur", timestamp: "2027-01-06T09:00:00+0000", replies: { data: [{ id: "c2", text: "Merci", username: "pace_your.self", timestamp: "2027-01-06T09:10:00+0000" }] } },
] } }, { id: "m2" }] };
const facebook = { data: [{ id: "1064_5", message: "Le mur", permalink_url: "https://www.facebook.com/reel/5", comments: { data: [
  { id: "5_1", message: "Bravo", created_time: "2027-01-06T09:00:00+0000" },
  { id: "5_2", message: "Merci", created_time: "2027-01-06T09:05:00+0000", from: { id: "1064", name: "Pace Yourself" }, parent: { id: "5_1" } },
] } }] };

type Call = { url: string; method: string; body: string };
const calls: Call[] = [];
const serve = ({ queued = [] as unknown[], claimed = queued, reply = () => Response.json({ id: "r1" }) } = {}) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const call = { url: String(input), method: init?.method ?? "GET", body: String(init?.body ?? "") };
    calls.push(call);
    if (call.url.startsWith("https://db")) {
      if (call.method === "GET") return Response.json(queued);
      if (call.method === "PATCH") return Response.json(call.body.includes('"sending"') ? claimed : []);
      return new Response(null, { status: 201 });
    }
    if (call.method === "POST") return reply();
    if (call.url.includes("fields=access_token")) return Response.json({ access_token: "PAGE", id: "1064" });
    return Response.json(call.url.includes("published_posts") ? facebook : instagram);
  });
const metaPosts = () => calls.filter((call) => call.method === "POST" && !call.url.startsWith("https://db"));
const patches = () => calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));

describe("social comments", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.stubEnv("IG_SYSTEM_USER_TOKEN", "SYSTEM");
    vi.stubEnv("IG_USER_ID", "1784");
    vi.stubEnv("FB_PAGE_ID", "1064");
    vi.stubEnv("INSTAGRAM_PUBLISH_DRY_RUN", "false");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("copies the comments of both networks and marks our own", async () => {
    serve();
    await expect(runCommentsTick(supabase, now)).resolves.toEqual({ read: 4, sent: 0, errors: [] });
    const saved = calls.find((call) => call.method === "POST" && call.url.startsWith("https://db"));
    expect(JSON.parse(saved?.body ?? "[]").map((row: Record<string, unknown>) => [row.external_id, row.parent_external_id, row.is_own, row.author_name])).toEqual([
      ["c1", null, false, "coureur"], ["c2", "c1", true, "pace_your.self"], ["5_1", null, false, null], ["5_2", "5_1", true, "Pace Yourself"],
    ]);
    expect(saved?.body).not.toContain("reply_");
    expect(metaPosts()).toEqual([]);
  });

  it("sends a queued reply once, and nothing when another tick claimed it", async () => {
    serve({ queued: [ROW] });
    await expect(runCommentsTick(supabase, now)).resolves.toMatchObject({ sent: 1 });
    expect(metaPosts()).toHaveLength(1);
    expect(metaPosts()[0].url).toMatch(/\/c1\/replies$/);
    expect(patches()).toContainEqual(expect.objectContaining({ reply_status: "sent", reply_external_id: "r1" }));
    vi.restoreAllMocks();
    calls.length = 0;
    serve({ queued: [ROW], claimed: [] });
    await runCommentsTick(supabase, now);
    expect(metaPosts()).toEqual([]);
  });

  it("never resends after a lost answer, and keeps Meta's reason after a refusal", async () => {
    serve({ queued: [ROW], reply: () => new Response("{}", { status: 500 }) });
    await runCommentsTick(supabase, now);
    expect(patches()).toContainEqual({ reply_status: "failed", reply_error: LOST_REPLY_MESSAGE });
    vi.restoreAllMocks();
    calls.length = 0;
    serve({ queued: [ROW], reply: () => Response.json({ error: { code: 100, message: "Comment deleted" } }, { status: 400 }) });
    await runCommentsTick(supabase, now);
    expect(patches()).toContainEqual({ reply_status: "failed", reply_error: "Comment deleted" });
  });

  it("answers on Facebook with the page token, and under the parent on Instagram", async () => {
    serve();
    const client = createCommentsClient(credentials);
    await client.reply({ platform: "facebook", external_id: "5_1", parent_external_id: null }, "Merci");
    await client.reply({ platform: "instagram", external_id: "c9", parent_external_id: "c1" }, "Merci");
    expect(metaPosts()[0].url).toMatch(/\/5_1\/comments$/);
    expect(metaPosts()[0].body).toContain("access_token=PAGE");
    expect(metaPosts()[1].url).toMatch(/\/c1\/replies$/);
  });

  it("calls nothing in simulation", async () => {
    vi.stubEnv("INSTAGRAM_PUBLISH_DRY_RUN", "true");
    serve();
    await expect(runCommentsTick(supabase, now)).resolves.toBeNull();
    expect(calls).toEqual([]);
  });
});
