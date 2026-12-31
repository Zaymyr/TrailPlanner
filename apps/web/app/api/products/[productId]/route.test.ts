import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchSupabaseUser: vi.fn() }));

vi.mock("../../../../lib/admin-audit-log", () => ({
  withAdminAudit: (handler: unknown) => handler,
  auditBody: () => ({}),
  shortAuditId: (id: string) => id,
}));
vi.mock("../../../../lib/supabase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/supabase")>()),
  fetchSupabaseUser: mocks.fetchSupabaseUser,
  getSupabaseAnonConfig: () => ({ supabaseUrl: "https://example.supabase.co", supabaseAnonKey: "anon" }),
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://example.supabase.co", supabaseServiceRoleKey: "service" }),
}));

import { DELETE } from "./route";

const PRODUCT = "11111111-1111-4111-8111-111111111111";
const OWNER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";

const callDelete = () =>
  DELETE(
    new NextRequest(`https://pace-yourself.com/api/products/${PRODUCT}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer token" },
    }),
    { params: { productId: PRODUCT } }
  );

describe("DELETE /api/products/[productId]", () => {
  let writes: Array<{ method: string; url: string }>;
  let isOfficial: boolean;

  beforeEach(() => {
    writes = [];
    isOfficial = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method) {
          writes.push({ method: init.method, url });
          return new Response(null, { status: 204 });
        }
        return Response.json([
          { id: PRODUCT, slug: "gel", name: "Gel", calories_kcal: 1, carbs_g: 1, sodium_mg: 0, protein_g: 0, fat_g: 0, created_by: OWNER, is_official: isOfficial },
        ]);
      })
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("archives the product and removes only the caller's favorite", async () => {
    mocks.fetchSupabaseUser.mockResolvedValue({ id: OWNER });

    expect((await callDelete()).status).toBe(200);
    expect(writes.map((write) => write.method)).toEqual(["PATCH", "DELETE"]);
    expect(writes[1].url).toContain(`product_id=eq.${PRODUCT}&user_id=eq.${OWNER}`);
  });

  it("refuses another runner, and the creator of an official product", async () => {
    mocks.fetchSupabaseUser.mockResolvedValue({ id: OTHER });
    expect((await callDelete()).status).toBe(403);

    isOfficial = true;
    mocks.fetchSupabaseUser.mockResolvedValue({ id: OWNER });
    expect((await callDelete()).status).toBe(403);
    expect(writes).toEqual([]);
  });
});
