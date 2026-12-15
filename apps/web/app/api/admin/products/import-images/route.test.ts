import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

vi.mock("../../../../../lib/http", () => ({ withSecurityHeaders: (response: Response) => response }));
vi.mock("../../../../../lib/supabase", () => ({
  getSupabaseAnonConfig: () => ({ supabaseUrl: "https://supabase.example", supabaseAnonKey: "anon-key" }),
  getSupabaseServiceConfig: () => ({ supabaseUrl: "https://supabase.example", supabaseServiceRoleKey: "service-key" }),
  extractBearerToken: (header: string | null) => header?.replace(/^Bearer\s+/i, "") ?? null,
  fetchSupabaseUser: () => Promise.resolve({ id: "99999999-9999-9999-9999-999999999999", appMetadata: { role: "admin" } }),
  isAdminUser: () => true,
}));

const EXTERNAL_ID = "11111111-1111-1111-1111-111111111111";
const BUCKET_ID = "22222222-2222-2222-2222-222222222222";
const BROKEN_ID = "33333333-3333-3333-3333-333333333333";
const EXTERNAL_URL = "https://www.1defy.fr/wp-content/gel.png";
const BUCKET_URL = `https://supabase.example/storage/v1/object/public/product-images/products/${BUCKET_ID}/image-1.webp`;
const BROKEN_URL = "https://cdn.shopify.com/missing.jpg";

let png: Buffer;

beforeAll(async () => {
  png = await sharp({ create: { width: 32, height: 32, channels: 3, background: "#ff8800" } }).png().toBuffer();
});

const rows = [
  { id: EXTERNAL_ID, name: "Gel", image_url: EXTERNAL_URL },
  { id: BUCKET_ID, name: "Barre", image_url: BUCKET_URL },
  { id: BROKEN_ID, name: "Boisson", image_url: BROKEN_URL },
];

const mockFetch = (patchRows: unknown[] = [{ id: EXTERNAL_ID }]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/rest/v1/products?") && (!init?.method || init.method === "GET")) return Response.json(rows);
      if (url === EXTERNAL_URL) return new Response(png, { headers: { "content-type": "image/png" } });
      if (url === BROKEN_URL) return new Response("not found", { status: 404 });
      if (url.includes("/storage/v1/object/product-images/")) return Response.json({ Key: "ok" });
      if (init?.method === "PATCH") return Response.json(patchRows);
      throw new Error(`Unexpected fetch ${url}`);
    })
  );

const request = (body: unknown) =>
  new NextRequest("http://localhost/api/admin/products/import-images", {
    method: "POST",
    headers: { authorization: "Bearer admin-token", "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const callsWith = (method: string) => vi.mocked(fetch).mock.calls.filter((call) => call[1]?.method === method);

describe("/api/admin/products/import-images", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is a dry run by default and writes nothing", async () => {
    mockFetch();
    const response = await POST(request({}));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ dryRun: true, candidates: 2, processed: 2, importedCount: 0, failedCount: 1, remaining: 2 });
    expect(body.results.map((result: { status: string }) => result.status)).toEqual(["would-import", "download-failed"]);
    expect(callsWith("POST")).toHaveLength(0);
    expect(callsWith("PATCH")).toHaveLength(0);
  });

  it("uploads a WebP under products/<id>/ then repoints image_url guarded on the old value", async () => {
    mockFetch();
    const response = await POST(request({ dryRun: false }));
    const body = await response.json();
    expect(body).toMatchObject({ dryRun: false, importedCount: 1, failedCount: 1, remaining: 1 });

    const [upload] = callsWith("POST");
    expect(String(upload[0])).toMatch(new RegExp(`/storage/v1/object/product-images/products/${EXTERNAL_ID}/image-\\d+\\.webp$`));
    expect((upload[1]?.headers as Record<string, string>)["Content-Type"]).toBe("image/webp");

    const [patch] = callsWith("PATCH");
    expect(String(patch[0])).toContain(`id=eq.${EXTERNAL_ID}`);
    expect(String(patch[0])).toContain(`image_url=eq.${encodeURIComponent(EXTERNAL_URL)}`);
    expect(JSON.parse(String(patch[1]?.body)).image_url).toMatch(
      new RegExp(`^https://supabase.example/storage/v1/object/public/product-images/products/${EXTERNAL_ID}/`)
    );
    expect(callsWith("DELETE")).toHaveLength(0);

    const download = vi.mocked(fetch).mock.calls.find((call) => String(call[0]) === EXTERNAL_URL);
    expect((download?.[1]?.headers as Record<string, string>)["User-Agent"]).toBe("PaceYourself/1.0 (+https://pace-yourself.com)");
  });

  it("removes the uploaded object when the row changed meanwhile", async () => {
    mockFetch([]);
    const body = await (await POST(request({ dryRun: false, productIds: [EXTERNAL_ID] }))).json();
    expect(body.results[0]).toMatchObject({ id: EXTERNAL_ID, status: "changed-concurrently" });
    expect(callsWith("DELETE")).toHaveLength(1);
  });

  it("rejects unknown fields", async () => {
    mockFetch();
    const response = await POST(request({ dryRun: false, apply: true }));
    expect(response.status).toBe(400);
  });
});
