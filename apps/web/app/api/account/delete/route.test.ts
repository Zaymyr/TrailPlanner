import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), fetchSupabaseUser: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));
vi.mock("../../../../lib/supabase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/supabase")>()),
  fetchSupabaseUser: mocks.fetchSupabaseUser,
  getSupabaseAnonConfig: () => ({ supabaseUrl: "https://example.supabase.co", supabaseAnonKey: "anon" }),
  getSupabaseServiceConfig: () => ({
    supabaseUrl: "https://example.supabase.co",
    supabaseServiceRoleKey: "service",
  }),
}));

import { DELETE } from "./route";

const USER = "user-1";
const OTHER = "user-2";

type Row = Record<string, unknown>;
type Database = Record<string, Row[]>;

/** In-memory PostgREST: an unknown table fails, as it does in production. */
const createFakeAdmin = (db: Database, users: Set<string>, failOnce: Set<string> = new Set()) => {
  const from = (table: string) => {
    const filters: Array<(row: Row) => boolean> = [];
    let action: "select" | "delete" | "update" = "select";
    let values: Row = {};

    const run = () => {
      const rows = db[table];
      if (!rows) return { data: null, error: { code: "PGRST205", message: `Unknown table ${table}` } };
      if (failOnce.delete(`${action}:${table}`)) return { data: null, error: { message: "Temporary failure" } };

      const matches = rows.filter((row) => filters.every((filter) => filter(row)));
      if (action === "delete") {
        db[table] = rows.filter((row) => !matches.includes(row));
        if (table === "races") {
          const ids = matches.map((row) => row.id);
          for (const plan of db.race_plans) if (ids.includes(plan.race_id)) plan.race_id = null;
        }
      }
      if (action === "update") matches.forEach((row) => Object.assign(row, values));
      return { data: matches, error: null };
    };

    const query = {
      select: () => query,
      delete: () => ((action = "delete"), query),
      update: (next: Row) => ((action = "update"), (values = next), query),
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
      neq: (column: string, value: unknown) => (filters.push((row) => row[column] !== value), query),
      in: (column: string, list: unknown[]) => (filters.push((row) => list.includes(row[column])), query),
      limit: () => query,
      then: (resolve: (result: ReturnType<typeof run>) => unknown) => Promise.resolve(run()).then(resolve),
    };
    return query;
  };

  return {
    from,
    auth: {
      admin: {
        deleteUser: async (id: string) => {
          // races.created_by is NO ACTION in the schema.
          if (db.races.some((race) => race.created_by === id)) return { error: { message: "Foreign key violation" } };
          users.delete(id);
          return { error: null };
        },
      },
    },
  };
};

const race = (id: string, overrides: Row = {}): Row => ({
  id,
  created_by: USER,
  gpx_storage_path: `${id}.gpx`,
  is_live: false,
  racebook_is_live: false,
  event_id: null,
  ...overrides,
});

const createDatabase = (): Database => ({
  races: [
    race("private"),
    race("live", { is_live: true }),
    race("event-draft", { event_id: "event-1" }),
    race("used-by-other"),
    race("shared-file", { gpx_storage_path: "live.gpx" }),
  ],
  race_plans: [
    { id: "own-plan", user_id: USER, race_id: "private", plan_gpx_path: "own-plan.gpx" },
    { id: "other-plan", user_id: OTHER, race_id: "used-by-other", plan_gpx_path: "other-plan.gpx" },
  ],
  products: [
    { id: "live-product", created_by: USER, is_live: true },
    { id: "archived-product", created_by: USER, is_live: false, is_archived: true },
    { id: "private-product", created_by: USER, is_live: false },
    { id: "other-product", created_by: OTHER, is_live: false },
  ],
  race_requests: [{ id: "request", user_id: USER }],
  user_profiles: [{ user_id: USER }, { user_id: OTHER }],
});

const callRoute = (token: string | null = "token") =>
  DELETE(
    new NextRequest("https://pace-yourself.com/api/account/delete", {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  );

describe("DELETE /api/account/delete", () => {
  let db: Database;
  let users: Set<string>;
  let deletedFiles: string[];

  beforeEach(() => {
    db = createDatabase();
    users = new Set([USER, OTHER]);
    deletedFiles = [];
    mocks.fetchSupabaseUser.mockResolvedValue({ id: USER });
    mocks.createClient.mockImplementation(() => createFakeAdmin(db, users));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        deletedFiles.push(url.split("/storage/v1/object/")[1]);
        return new Response(null, { status: 200 });
      })
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("removes the Auth user, the profile and every private row", async () => {
    const response = await callRoute();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect([...users]).toEqual([OTHER]);
    expect(db.user_profiles).toEqual([{ user_id: OTHER }]);
    expect(db.race_plans.map((row) => row.id)).toEqual(["other-plan"]);
    expect(db.race_requests).toEqual([]);
  });

  it("keeps catalog races and races planned by someone else, without their creator", async () => {
    await callRoute();

    expect(db.races.map((row) => [row.id, row.created_by])).toEqual([
      ["live", null],
      ["event-draft", null],
      ["used-by-other", null],
    ]);
    expect(db.race_plans[0].race_id).toBe("used-by-other");
  });

  it("keeps live and archived products and deletes private ones", async () => {
    await callRoute();

    expect(db.products).toEqual([
      { id: "live-product", created_by: null, is_live: true },
      { id: "archived-product", created_by: null, is_live: false, is_archived: true },
      { id: "other-product", created_by: OTHER, is_live: false },
    ]);
  });

  it("only deletes files that no surviving row uses", async () => {
    await callRoute();

    expect(deletedFiles).toEqual(["plan-gpx/own-plan.gpx", "race-gpx/private.gpx"]);
  });

  it("leaves everything in place when a lookup fails", async () => {
    mocks.createClient.mockImplementation(() => createFakeAdmin(db, users, new Set(["select:races"])));

    expect((await callRoute()).status).toBe(500);
    expect(db).toEqual(createDatabase());
    expect(deletedFiles).toEqual([]);
  });

  it.each(["delete:race_plans", "delete:races", "update:races", "update:products", "delete:user_profiles"])(
    "finishes on retry after a failure on %s",
    async (failure) => {
      const failOnce = new Set([failure]);
      mocks.createClient.mockImplementation(() => createFakeAdmin(db, users, failOnce));

      expect((await callRoute()).status).toBe(500);
      expect(users.has(USER)).toBe(true);

      expect((await callRoute()).status).toBe(200);
      expect(users.has(USER)).toBe(false);
      expect(db.user_profiles).toEqual([{ user_id: OTHER }]);
      expect(db.races.map((row) => row.id)).toEqual(["live", "event-draft", "used-by-other"]);
    }
  );

  it("rejects a request without a valid session", async () => {
    expect((await callRoute(null)).status).toBe(401);

    mocks.fetchSupabaseUser.mockResolvedValue(null);
    expect((await callRoute()).status).toBe(401);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
