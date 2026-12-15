import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auditBody, auditResponse, withAdminAudit } from "../../../../../lib/admin-audit-log";
import { withSecurityHeaders } from "../../../../../lib/http";
import {
  IMAGE_UPLOAD_CACHE_CONTROL,
  InvalidImageError,
  OPTIMIZED_IMAGE_CONTENT_TYPE,
  OPTIMIZED_IMAGE_EXTENSION,
  optimizeImageFile,
} from "../../../../../lib/optimized-image";
import { requireAdminAuth, serviceHeaders } from "../../../../../lib/organizer";

/**
 * Admin-only maintenance: copies the images that live products hotlink from brand sites into the
 * `product-images` bucket (WebP through `optimizeImageFile`) and repoints `products.image_url`.
 *
 * - Dry run by default: `{ "dryRun": false }` is required to upload and update anything.
 * - Batched (`limit`, default 20) so one call stays well inside the function time budget; the
 *   response gives `remaining` so the caller re-runs until it reaches 0.
 * - The original URL is replaced only after the upload succeeded, with an optimistic guard on the
 *   previous value; an upload or update failure leaves the row untouched (the orphan object is
 *   removed). External originals are never deleted.
 * - Products without any `image_url` are out of scope (nothing to copy); clients show the fuel-type
 *   fallback of `ProductImage` for them.
 */

export const maxDuration = 300;

const PRODUCT_IMAGES_BUCKET = "product-images";
const PUBLIC_BUCKET_MARKER = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`;
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 15_000;
const DOWNLOAD_USER_AGENT = "PaceYourself/1.0 (+https://pace-yourself.com)";
const DOWNLOAD_ACCEPT = "image/avif,image/webp,image/png,image/jpeg;q=0.9,*/*;q=0.5";

const bodySchema = z
  .object({
    dryRun: z.boolean().optional().default(true),
    limit: z.number().int().min(1).max(50).optional().default(20),
    productIds: z.array(z.string().uuid()).min(1).max(50).optional(),
  })
  .strict();

const productRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  image_url: z.string(),
});

type ProductRow = z.infer<typeof productRowSchema>;

type ImageImportStatus =
  | "would-import"
  | "imported"
  | "invalid-source-url"
  | "download-failed"
  | "too-large"
  | "invalid-image"
  | "upload-failed"
  | "update-failed"
  | "changed-concurrently"
  | "unexpected-error";

type ImageImportResult = {
  id: string;
  name: string;
  sourceUrl: string;
  status: ImageImportStatus;
  imageUrl?: string;
  sourceBytes?: number;
  optimizedBytes?: number;
  detail?: string;
};

const FAILURE_STATUSES = new Set<ImageImportStatus>([
  "invalid-source-url",
  "download-failed",
  "too-large",
  "invalid-image",
  "upload-failed",
  "update-failed",
  "changed-concurrently",
  "unexpected-error",
]);

const isProductBucketUrl = (imageUrl: string, supabaseUrl: string) =>
  imageUrl.startsWith(`${supabaseUrl.replace(/\/$/, "")}${PUBLIC_BUCKET_MARKER}`);

const json = (body: unknown, status = 200) => withSecurityHeaders(NextResponse.json(body, { status }));

const parseSourceUrl = (value: string): URL | null => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
};

type Download = { ok: true; bytes: ArrayBuffer; contentType: string } | { ok: false; status: ImageImportStatus; detail: string };

const downloadSource = async (url: URL): Promise<Download> => {
  let response: Response;
  try {
    response = await fetch(url, {
      // Identifies the bot honestly (same convention as the MET Norway and Overpass clients): some
      // brand sites answer 403 to the default runtime agent.
      headers: { Accept: DOWNLOAD_ACCEPT, "User-Agent": DOWNLOAD_USER_AGENT },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
  } catch (error) {
    return { ok: false, status: "download-failed", detail: error instanceof Error ? error.message : "network error" };
  }
  if (!response.ok) return { ok: false, status: "download-failed", detail: `HTTP ${response.status}` };

  const declaredLength = Number(response.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_SOURCE_BYTES) return { ok: false, status: "too-large", detail: `${declaredLength} bytes` };

  const bytes = await response.arrayBuffer().catch(() => null);
  if (!bytes) return { ok: false, status: "download-failed", detail: "unreadable body" };
  if (bytes.byteLength > MAX_SOURCE_BYTES) return { ok: false, status: "too-large", detail: `${bytes.byteLength} bytes` };

  return { ok: true, bytes, contentType: response.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream" };
};

async function importOne(
  product: ProductRow,
  serviceConfig: { supabaseUrl: string; supabaseServiceRoleKey: string },
  dryRun: boolean
): Promise<ImageImportResult> {
  const base = { id: product.id, name: product.name, sourceUrl: product.image_url };

  const sourceUrl = parseSourceUrl(product.image_url);
  if (!sourceUrl) return { ...base, status: "invalid-source-url", detail: "only https URLs are imported" };

  const download = await downloadSource(sourceUrl);
  if (!download.ok) return { ...base, status: download.status, detail: download.detail };

  let optimized: ArrayBuffer;
  try {
    optimized = await optimizeImageFile(new File([download.bytes], "source", { type: download.contentType }));
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return { ...base, status: "invalid-image", detail: download.contentType, sourceBytes: download.bytes.byteLength };
    }
    throw error;
  }

  const sizes = { sourceBytes: download.bytes.byteLength, optimizedBytes: optimized.byteLength };
  if (dryRun) return { ...base, ...sizes, status: "would-import" };

  const storagePath = `products/${product.id}/image-${Date.now()}.${OPTIMIZED_IMAGE_EXTENSION}`;
  const objectUrl = `${serviceConfig.supabaseUrl}/storage/v1/object/${PRODUCT_IMAGES_BUCKET}/${storagePath}`;

  const uploadResponse = await fetch(objectUrl, {
    method: "POST",
    headers: {
      ...serviceHeaders(serviceConfig, OPTIMIZED_IMAGE_CONTENT_TYPE),
      "cache-control": IMAGE_UPLOAD_CACHE_CONTROL,
      "x-upsert": "true",
    },
    body: optimized,
  }).catch(() => null);

  if (!uploadResponse?.ok) {
    const detail = uploadResponse ? `HTTP ${uploadResponse.status}` : "network error";
    return { ...base, ...sizes, status: "upload-failed", detail };
  }

  const removeUploadedObject = () =>
    fetch(objectUrl, { method: "DELETE", headers: serviceHeaders(serviceConfig, "") }).catch(() => null);

  const publicUrl = `${serviceConfig.supabaseUrl}${PUBLIC_BUCKET_MARKER}${storagePath}`;

  // Guarded on the URL read at the start, so a concurrent manual image change is never overwritten.
  const updateResponse = await fetch(
    `${serviceConfig.supabaseUrl}/rest/v1/products?id=eq.${product.id}&image_url=eq.${encodeURIComponent(product.image_url)}`,
    {
      method: "PATCH",
      headers: { ...serviceHeaders(serviceConfig), Prefer: "return=representation" },
      body: JSON.stringify({ image_url: publicUrl }),
      cache: "no-store",
    }
  ).catch(() => null);

  if (!updateResponse?.ok) {
    await removeUploadedObject();
    const detail = updateResponse ? `HTTP ${updateResponse.status}` : "network error";
    return { ...base, ...sizes, status: "update-failed", detail };
  }

  const updatedRows = (await updateResponse.json().catch(() => null)) as unknown;
  if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
    await removeUploadedObject();
    return { ...base, ...sizes, status: "changed-concurrently", detail: "image_url changed during the import" };
  }

  return { ...base, ...sizes, status: "imported", imageUrl: publicUrl };
}

async function postRoute(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;

  const parsedBody = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsedBody.success) {
    return json({ message: parsedBody.error.issues[0]?.message ?? "Invalid payload." }, 400);
  }

  const { dryRun, limit, productIds } = parsedBody.data;
  const serviceConfig = auth.serviceConfig;
  const supabaseUrl = serviceConfig.supabaseUrl.replace(/\/$/, "");

  const filters = ["is_live=eq.true", "is_archived=eq.false", "image_url=not.is.null", "select=id,name,image_url", "order=id.asc"];
  if (productIds) filters.push(`id=in.(${productIds.join(",")})`);

  const productsResponse = await fetch(`${supabaseUrl}/rest/v1/products?${filters.join("&")}`, {
    headers: serviceHeaders(serviceConfig, ""),
    cache: "no-store",
  });

  if (!productsResponse.ok) {
    console.error("Product image import: unable to load products", productsResponse.status, await productsResponse.text());
    return json({ message: "Unable to load products." }, 502);
  }

  const parsedRows = z.array(productRowSchema).safeParse(await productsResponse.json().catch(() => null));
  if (!parsedRows.success) {
    console.error("Product image import: unexpected products payload", parsedRows.error.issues[0]);
    return json({ message: "Unable to read products." }, 502);
  }

  const candidates = parsedRows.data.filter((row) => row.image_url.trim() && !isProductBucketUrl(row.image_url, supabaseUrl));
  const batch = candidates.slice(0, limit);
  const results: ImageImportResult[] = [];

  // Sequential on purpose: brand sites rate-limit hotlink downloads and sharp is CPU bound.
  for (const product of batch) {
    let result: ImageImportResult;
    try {
      result = await importOne(product, { ...serviceConfig, supabaseUrl }, dryRun);
    } catch (error) {
      result = {
        id: product.id,
        name: product.name,
        sourceUrl: product.image_url,
        status: "unexpected-error",
        detail: error instanceof Error ? error.message : "unexpected error",
      };
    }
    if (FAILURE_STATUSES.has(result.status)) {
      console.warn("Product image import failed", { productId: result.id, status: result.status, detail: result.detail });
    }
    results.push(result);
  }

  const counts = results.reduce<Partial<Record<ImageImportStatus, number>>>((summary, result) => {
    summary[result.status] = (summary[result.status] ?? 0) + 1;
    return summary;
  }, {});
  const importedCount = counts.imported ?? 0;

  return json({
    dryRun,
    candidates: candidates.length,
    processed: results.length,
    importedCount,
    failedCount: results.filter((result) => FAILURE_STATUSES.has(result.status)).length,
    // In a dry run nothing moves, so the next call would see the same candidates.
    remaining: candidates.length - importedCount,
    counts,
    results,
  });
}

export const POST = withAdminAudit(postRoute, {
  action: "product.image-import",
  targetType: "product",
  targetId: () => "catalogue",
  skip: (c) => auditBody(c).dryRun !== false,
  summary: (c) => `Images produits rapatriées dans le bucket (${auditResponse(c).importedCount ?? 0} produits)`,
  after: (c) => ({
    limit: auditBody(c).limit ?? 20,
    productIds: Array.isArray(auditBody(c).productIds) ? (auditBody(c).productIds as unknown[]).length : null,
    importedCount: auditResponse(c).importedCount,
    failedCount: auditResponse(c).failedCount,
    remaining: auditResponse(c).remaining,
  }),
});
