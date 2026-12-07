import { describe, expect, it, vi } from "vitest";

import { computePlan, DEFAULT_REEL_AUTOMATION_SETTINGS, loadRaceReels, plannerOptionsFrom, type ReelAutomationSettings } from "../reel-automation";
import {
  advanceLundiItem,
  diffLundiPlan,
  LundiAutomationSkip,
  pickDueLundi,
  refreshLundiPlan,
  runLundiAutomationTick,
  trackLundiRenders,
  type LundiAutomationDeps,
  type LundiItem,
  type LundiItemRepository,
} from "./lundi-automation";
import { assembleLundiReelContent } from "./lundi-content";
import { lundiSlotDays, pickLundiRace, planLundiReels, type LundiFormat, type LundiPlanOptions } from "./lundi-planner";

const NOW = new Date("2026-12-04T10:00:00Z"); // Friday in Paris
const TODAY = "2026-12-04";
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const format = (n: number, date: string, overrides: Partial<LundiFormat> = {}): LundiFormat => ({
  raceId: uuid(n), name: `Format ${n}`, distanceKm: 50, elevationGainM: 2_000, isLive: true, participationMode: null,
  raceDate: date, editionStartDate: null, eventDate: null, eventId: uuid(100 + n), editionId: uuid(200 + n), eventName: `Event ${n}`, abroad: false,
  ...overrides,
});

const options = (overrides: Partial<LundiPlanOptions> = {}): LundiPlanOptions => ({
  today: TODAY, leadDays: 3, enabled: true, occupiedDates: [], coveredRaceIds: [], pinned: [], ...overrides,
});

describe("lundi planner", () => {
  it("plans the Mondays of the horizon only when the series is on", () => {
    expect(lundiSlotDays(TODAY)).toEqual(["2026-12-07", "2026-12-14", "2026-12-21"]);
    expect(planLundiReels([format(1, "2026-12-19")], [], options({ enabled: false }))).toEqual([]);
  });

  it("picks the race of the week, France first, then the event with more formats, told by its longest format", () => {
    const abroad = format(1, "2026-12-19", { distanceKm: 170, abroad: true });
    const single = format(2, "2026-12-19", { distanceKm: 120 });
    const short = format(3, "2026-12-20", { distanceKm: 25, eventId: uuid(900), editionId: uuid(901) });
    const long = format(4, "2026-12-20", { distanceKm: 80, eventId: uuid(900), editionId: uuid(901) });
    expect(pickLundiRace("2026-12-14", [abroad, single, short, long], new Set())?.format.raceId).toBe(long.raceId);
    expect(pickLundiRace("2026-12-14", [abroad, single], new Set())?.format.raceId).toBe(single.raceId);
  });

  it("never picks a relay, a walk or a format without a D+, and looks at later weeks when the week is empty", () => {
    const noGain = format(1, "2026-12-16", { elevationGainM: null });
    const relay = format(2, "2026-12-16", { name: "Relais à 4" });
    const later = format(3, "2026-12-30");
    const pick = pickLundiRace("2026-12-14", [noGain, relay, later], new Set());
    expect(pick?.format.raceId).toBe(later.raceId);
    expect(pick?.weekOffset).toBe(2);
    expect(pickLundiRace("2026-12-14", [noGain, relay, format(4, "2027-03-01")], new Set())).toBeNull();
  });

  it("skips a Monday too close, taken by another publication or without a race, and never reuses an edition", () => {
    const race = format(1, "2026-12-19");
    // Four days of lead time: Monday the 7th is three days away, so too close.
    const slots = planLundiReels([race], [], options({ leadDays: 4, occupiedDates: ["2026-12-21"] }));
    expect(slots.map((slot) => [slot.plannedPublishDate, slot.status, slot.reason, slot.raceId])).toEqual([
      ["2026-12-07", "skipped", "too_late", null],
      ["2026-12-14", "planned", null, race.raceId],
      ["2026-12-21", "skipped", "occupied", null],
    ]);
    // The only race is used by the 14th: the 21st has none left.
    expect(planLundiReels([race], [], options({ leadDays: 4 }))[2]).toMatchObject({ status: "skipped", reason: "no_candidate" });
    // A race the series already told (a render not failed) is not picked again.
    expect(planLundiReels([race], [], options({ leadDays: 4, coveredRaceIds: [race.raceId] }))[1]).toMatchObject({ status: "skipped", reason: "no_candidate" });
    // An edition used by a slot in flight is not picked either.
    expect(planLundiReels([race], [{ plannedPublishDate: "2026-12-07", status: "drafted", editionKey: `edition:${race.editionId}` }], options())
      .map((slot) => [slot.plannedPublishDate, slot.reason])).toEqual([["2026-12-14", "no_candidate"], ["2026-12-21", "no_candidate"]]);
  });

  it("keeps the race the admin chose, even inside the lead time, and does not give it to another Monday", () => {
    const race = format(1, "2026-12-19");
    const slots = planLundiReels([race], [], options({ leadDays: 5, pinned: [{ plannedPublishDate: "2026-12-07", raceId: race.raceId, editionKey: `edition:${race.editionId}`, raceName: "Event 1" }] }));
    expect(slots[0]).toMatchObject({ plannedPublishDate: "2026-12-07", status: "planned", raceId: race.raceId });
    expect(slots[1]).toMatchObject({ plannedPublishDate: "2026-12-14", status: "skipped", reason: "no_candidate" });
  });
});

const item = (overrides: Partial<LundiItem> = {}): LundiItem => ({
  id: uuid(1), planned_publish_date: "2026-12-07", race_id: uuid(50), edition_key: "edition:x", pinned: false,
  status: "planned", step: null, attempts: 0, error: null, reason: null, work: null, render_job_id: null, social_post_id: null,
  locked_until: null, created_at: "", updated_at: "", ...overrides,
});

const settings = (overrides: Partial<ReelAutomationSettings> = {}): ReelAutomationSettings => ({
  ...DEFAULT_REEL_AUTOMATION_SETTINGS, generation_enabled: true, lundi_reel_enabled: true, ...overrides,
});

const memory = (initial: LundiItem[]) => {
  const rows = new Map(initial.map((row) => [row.id, { ...row }]));
  const inserted: Array<Record<string, unknown>> = [];
  const removed: string[] = [];
  const repository: LundiItemRepository = {
    list: async () => Array.from(rows.values()).map((row) => ({ ...row })),
    get: async (id) => rows.get(id) ?? null,
    insert: async (newRows) => { inserted.push(...newRows); },
    update: async (id, patch, filter) => {
      const row = rows.get(id);
      if (!row) return null;
      if (filter === "status=eq.generating" && row.status !== "generating") return null;
      if (filter === "status=eq.drafted" && row.status !== "drafted") return null;
      Object.assign(row, patch);
      return { ...row };
    },
    remove: async (ids) => { removed.push(...ids); },
    claim: async (id, _now, until) => {
      const row = rows.get(id);
      if (!row || (row.status !== "planned" && row.status !== "generating")) return null;
      Object.assign(row, { status: "generating", locked_until: until.toISOString() });
      return { ...row };
    },
  };
  return { repository, rows, inserted, removed };
};

const deps = (repository: LundiItemRepository, overrides: Partial<LundiAutomationDeps> = {}): LundiAutomationDeps => ({
  now: () => NOW,
  items: repository,
  getSettings: async () => settings(),
  loadCatalog: vi.fn(async () => ({ formats: [], occupiedDates: [], coveredRaceIds: [] })),
  hasDuplicate: vi.fn(async () => false),
  steps: { content: vi.fn(async () => ({ chapters: [] })), render: vi.fn(async () => uuid(99)) },
  getJobs: vi.fn(async () => new Map()),
  isJobStale: () => false,
  ensureAutoDraft: vi.fn(async () => ({ id: uuid(77) })),
  schedulePost: vi.fn(async () => ({ ok: true as const })),
  ...overrides,
});

describe("lundi plan refresh", () => {
  it("inserts the new Mondays, rewrites a changed one from the text and never writes the pin", () => {
    const stored = item({ id: uuid(2), planned_publish_date: "2026-12-14", race_id: uuid(51), step: "render", work: { chapters: [] } });
    const changes = diffLundiPlan([stored], [
      { plannedPublishDate: "2026-12-14", status: "planned", reason: null, raceId: uuid(60), editionKey: "edition:y", raceName: "Y" },
      { plannedPublishDate: "2026-12-21", status: "skipped", reason: "no_candidate", raceId: null, editionKey: null, raceName: null },
    ], TODAY);
    expect(changes.inserts).toEqual([{ planned_publish_date: "2026-12-21", race_id: null, edition_key: null, status: "skipped", reason: "no_candidate" }]);
    expect(changes.updates).toEqual([{ id: uuid(2), patch: { planned_publish_date: "2026-12-14", race_id: uuid(60), edition_key: "edition:y", status: "planned", reason: null, error: null, work: null, step: null, attempts: 0 } }]);
  });

  it("marks a past Monday never generated as too late and keeps the history", () => {
    const past = item({ planned_publish_date: "2026-11-30" });
    const done = item({ id: uuid(2), planned_publish_date: "2026-11-23", status: "scheduled" });
    const changes = diffLundiPlan([past, done], [], TODAY);
    expect(changes.updates).toEqual([{ id: uuid(1), patch: { status: "skipped", reason: "too_late", error: null } }]);
    expect(changes.deletes).toEqual([]);
  });

  it("removes the Mondays still waiting when the series is turned off, without reading the catalogue", async () => {
    const { repository, removed } = memory([item({ planned_publish_date: "2026-12-14" }), item({ id: uuid(2), planned_publish_date: "2026-12-21", status: "drafted" })]);
    const d = deps(repository);
    await refreshLundiPlan(d, settings({ lundi_reel_enabled: false }), TODAY);
    expect(removed).toEqual([uuid(1)]);
    expect(d.loadCatalog).not.toHaveBeenCalled();
  });

  it("does nothing for a series that was never turned on", async () => {
    const { repository, inserted } = memory([]);
    const d = deps(repository);
    expect(await refreshLundiPlan(d, settings({ lundi_reel_enabled: false }), TODAY)).toEqual({ slots: 0, inserted: 0, updated: 0, deleted: 0 });
    expect(inserted).toEqual([]);
    expect(d.loadCatalog).not.toHaveBeenCalled();
  });
});

describe("lundi executor", () => {
  it("starts a slot lead_days before its Monday, only with a race", () => {
    expect(pickDueLundi([item()], settings(), TODAY, NOW)?.id).toBe(uuid(1));
    expect(pickDueLundi([item({ planned_publish_date: "2026-12-14" })], settings(), TODAY, NOW)).toBeNull();
    expect(pickDueLundi([item({ race_id: null })], settings(), TODAY, NOW)).toBeNull();
  });

  it("writes the content, then launches the render", async () => {
    const { repository, rows } = memory([item()]);
    const d = deps(repository);
    await advanceLundiItem(d, settings(), await repository.list(), TODAY);
    expect(rows.get(uuid(1))).toMatchObject({ status: "generating", step: "render", work: { chapters: [] }, locked_until: null });
    await advanceLundiItem(d, settings(), await repository.list(), TODAY);
    expect(rows.get(uuid(1))).toMatchObject({ status: "rendering", render_job_id: uuid(99) });
  });

  it("skips a race already told, unless the admin chose it", async () => {
    const duplicate = memory([item()]);
    await advanceLundiItem(deps(duplicate.repository, { hasDuplicate: vi.fn(async () => true) }), settings(), [item()], TODAY);
    expect(duplicate.rows.get(uuid(1))).toMatchObject({ status: "skipped", reason: "duplicate" });

    const pinned = memory([item({ pinned: true })]);
    const d = deps(pinned.repository, { hasDuplicate: vi.fn(async () => true) });
    await advanceLundiItem(d, settings(), [item({ pinned: true })], TODAY);
    expect(pinned.rows.get(uuid(1))).toMatchObject({ status: "generating", step: "render" });
    expect(d.hasDuplicate).not.toHaveBeenCalled();
  });

  it("skips a race that cannot make a reel and fails after three attempts", async () => {
    const missing = memory([item()]);
    await advanceLundiItem(deps(missing.repository, { steps: { content: vi.fn(async () => { throw new LundiAutomationSkip("Distance inconnue."); }), render: vi.fn() } }), settings(), [item()], TODAY);
    expect(missing.rows.get(uuid(1))).toMatchObject({ status: "skipped", reason: "ineligible", error: "Distance inconnue." });

    const failing = memory([item()]);
    const d = deps(failing.repository, { steps: { content: vi.fn(async () => { throw new Error("Texte à revoir : chiffre absent."); }), render: vi.fn() } });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (let attempt = 0; attempt < 3; attempt += 1) await advanceLundiItem(d, settings(), await failing.repository.list(), TODAY);
    expect(failing.rows.get(uuid(1))).toMatchObject({ status: "failed", attempts: 3, error: "Texte à revoir : chiffre absent." });
    vi.restoreAllMocks();
  });

  it("generates nothing when generation or the series is off", async () => {
    for (const off of [{ generation_enabled: false }, { lundi_reel_enabled: false }]) {
      const { repository, rows } = memory([item()]);
      const d = deps(repository, { getSettings: async () => settings(off), loadCatalog: vi.fn(async () => ({ formats: [format(1, "2026-12-09", { raceId: uuid(50) })], occupiedDates: [], coveredRaceIds: [] })) });
      const result = await runLundiAutomationTick(d);
      expect(result.advanced).toBeNull();
      expect(d.steps.content).not.toHaveBeenCalled();
      expect(rows.get(uuid(1))?.status).not.toBe("generating");
    }
  });

  it("leaves a finished reel as a draft unless the series publishes by itself", async () => {
    const job = { id: uuid(99), status: "done", message: null, created_at: "", updated_at: "" };
    const rendering = () => memory([item({ status: "rendering", render_job_id: uuid(99) })]);

    // The two general switches on, the series' own publication switch off: a draft to review.
    const reviewed = rendering();
    const d1 = deps(reviewed.repository, { getJobs: vi.fn(async () => new Map([[uuid(99), job]])) });
    await trackLundiRenders(d1, settings({ auto_publish_enabled: true }), await reviewed.repository.list());
    expect(reviewed.rows.get(uuid(1))).toMatchObject({ status: "drafted", social_post_id: uuid(77) });
    expect(d1.schedulePost).not.toHaveBeenCalled();

    // The series' switch alone is not enough either: the general publication switch must be on.
    const alone = rendering();
    const d2 = deps(alone.repository, { getJobs: vi.fn(async () => new Map([[uuid(99), job]])) });
    await trackLundiRenders(d2, settings({ lundi_reel_auto_publish: true }), await alone.repository.list());
    expect(d2.schedulePost).not.toHaveBeenCalled();

    const published = rendering();
    const d3 = deps(published.repository, { getJobs: vi.fn(async () => new Map([[uuid(99), job]])) });
    await trackLundiRenders(d3, settings({ auto_publish_enabled: true, lundi_reel_auto_publish: true }), await published.repository.list());
    expect(d3.schedulePost).toHaveBeenCalledWith(uuid(77), "2026-12-07T18:00");
    expect(published.rows.get(uuid(1))).toMatchObject({ status: "scheduled" });
  });

  it("fails a slot whose render failed or disappeared", async () => {
    const failed = memory([item({ status: "rendering", render_job_id: uuid(99) })]);
    await trackLundiRenders(deps(failed.repository, { getJobs: vi.fn(async () => new Map([[uuid(99), { id: uuid(99), status: "failed", message: "Chrome a planté", created_at: "", updated_at: "" }]])) }), settings(), await failed.repository.list());
    expect(failed.rows.get(uuid(1))).toMatchObject({ status: "failed", error: "Rendu en échec : Chrome a planté" });
    const gone = memory([item({ status: "rendering", render_job_id: uuid(99) })]);
    await trackLundiRenders(deps(gone.repository), settings(), await gone.repository.list());
    expect(gone.rows.get(uuid(1))).toMatchObject({ status: "failed", error: "Le rendu a été supprimé." });
  });
});

describe("lundi series and the 3D reels", () => {
  it("reserves the Monday for the series while it is on", () => {
    expect(plannerOptionsFrom(settings(), TODAY, []).blockedWeekdays).toEqual([1]);
    expect(plannerOptionsFrom(settings({ lundi_reel_enabled: false }), TODAY, []).blockedWeekdays).toEqual([]);
  });

  it("takes no place in the weekly cap of the 3D reels once its post is scheduled", () => {
    const ultra = { raceId: uuid(60), name: "Ultra", distanceKm: 80, isLive: true, hasGpx: true, raceDate: "2026-12-26", editionStartDate: null, eventDate: null, eventId: uuid(61), editionId: uuid(62) };
    // The Monday reel of 14 December, scheduled at 18:00 Paris, in the week the 3D reel aims at (19 December).
    const catalog = { formats: [ultra], priorReels: [], scheduledPosts: [{ id: uuid(77), scheduledAt: "2026-12-14T17:00:00Z" }] };
    const capped = settings({ max_per_week: 1 });
    // Read as a post scheduled by hand, it would fill the week and push the 3D reel to the week before.
    expect(computePlan(catalog, [], capped, TODAY).planned[0]?.plannedPublishDate).toBe("2026-12-13");
    expect(computePlan({ ...catalog, lundiPostIds: [uuid(77)] }, [], capped, TODAY).planned[0]?.plannedPublishDate).toBe("2026-12-19");
  });

  it("never counts as the 3D reel of its race", async () => {
    const urls: string[] = [];
    const fetcher = (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      const rows = String(input).includes("/video_render_jobs?")
        ? [{ race_id: uuid(50), created_at: "2026-12-01T10:00:00Z", series: "lundi" }]
        : [{ race_id: uuid(50), created_at: "2026-12-01T12:00:00Z", series: "lundi" }, { race_id: uuid(50), created_at: "2026-11-20T12:00:00Z", series: null }];
      return new Response(JSON.stringify(rows), { status: 200 });
    }) as typeof fetch;
    const reels = await loadRaceReels({ supabaseUrl: "https://db.example", supabaseServiceRoleKey: "key" }, uuid(50), { renderJobId: null, socialPostId: null }, fetcher);
    expect(reels).toEqual([{ raceId: uuid(50), createdAt: "2026-11-20T12:00:00Z" }]);
    expect(urls.every((url) => url.includes("series:content->>series"))).toBe(true);
  });

  it("marks its stored reel text, so the reel planner can tell it from a 3D reel", () => {
    const content = assembleLundiReelContent({ chapters: [{ id: "hook", voice: "La course du lundi.", weekNumber: 50, name: "SAINTELYON", ghosts: [] }, { id: "finish", voice: "À lundi." }] }, { caption: "Texte", hashtags: ["trail"], coverText: "SaintéLyon" });
    expect(content.series).toBe("lundi");
  });
});
