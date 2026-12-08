import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auditBody, withAdminAudit } from "../../../../lib/admin-audit-log";
import { brandPromoListResponseSchema, brandPromoUpsertSchema, normalizeBrandKey } from "../../../../lib/brand-promos";
import { withSecurityHeaders } from "../../../../lib/http";
import { requireAdminAuth, serviceHeaders } from "../../../../lib/organizer";

const SELECT = "brand,promo_code,discount_label,description,website_url,is_active,expires_at,updated_at";

const rowSchema = z.object({
  brand: z.string(),
  promo_code: z.string(),
  discount_label: z.string().nullable(),
  description: z.string().nullable(),
  website_url: z.string(),
  is_active: z.boolean(),
  expires_at: z.string().nullable(),
  updated_at: z.string(),
});

type Row = z.infer<typeof rowSchema>;

const mapRow = (row: Row) => ({
  brand: row.brand,
  promoCode: row.promo_code,
  discountLabel: row.discount_label,
  description: row.description,
  websiteUrl: row.website_url,
  isActive: row.is_active,
  expiresAt: row.expires_at,
  updatedAt: row.updated_at,
});

const json = (body: unknown, status = 200) => withSecurityHeaders(NextResponse.json(body, { status }));

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;

  try {
    const response = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/brand_promo_codes?select=${SELECT}&order=brand.asc`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" },
    );
    if (!response.ok) {
      console.error("Unable to load brand promo codes", await response.text());
      return json({ message: "Unable to load promo codes." }, 502);
    }
    const rows = z.array(rowSchema).parse(await response.json());
    return json(brandPromoListResponseSchema.parse({ promos: rows.map(mapRow) }));
  } catch (error) {
    console.error("Unexpected error while loading brand promo codes", error);
    return json({ message: "Unable to load promo codes." }, 500);
  }
}

async function putRoute(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;

  const parsed = brandPromoUpsertSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return json({ message: parsed.error.issues[0]?.message ?? "Invalid promo code." }, 400);
  }
  const promo = parsed.data;
  const base = `${auth.serviceConfig.supabaseUrl}/rest/v1/brand_promo_codes`;

  try {
    // The brand is unique case-insensitively: reuse the stored spelling when one exists.
    const existingResponse = await fetch(`${base}?select=brand`, {
      headers: serviceHeaders(auth.serviceConfig, ""),
      cache: "no-store",
    });
    if (!existingResponse.ok) {
      console.error("Unable to read brand promo code", await existingResponse.text());
      return json({ message: "Unable to save promo code." }, 502);
    }
    const existing = z.array(z.object({ brand: z.string() })).parse(await existingResponse.json());
    const brand = existing.find((row) => normalizeBrandKey(row.brand) === normalizeBrandKey(promo.brand))?.brand ?? promo.brand;

    const response = await fetch(`${base}?on_conflict=brand`, {
      method: "POST",
      headers: {
        ...serviceHeaders(auth.serviceConfig),
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        brand,
        promo_code: promo.promoCode,
        discount_label: promo.discountLabel,
        description: promo.description,
        website_url: promo.websiteUrl,
        is_active: promo.isActive,
        expires_at: promo.expiresAt,
        updated_at: new Date().toISOString(),
        updated_by: auth.user.id,
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("Unable to save brand promo code", await response.text());
      return json({ message: "Unable to save promo code." }, 502);
    }
    const [saved] = z.array(rowSchema).parse(await response.json());
    if (!saved) return json({ message: "Unable to save promo code." }, 502);
    return json({ promo: mapRow(saved) });
  } catch (error) {
    console.error("Unexpected error while saving brand promo code", error);
    return json({ message: "Unable to save promo code." }, 500);
  }
}

async function deleteRoute(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ("error" in auth) return auth.error;

  const brand = request.nextUrl.searchParams.get("brand")?.trim();
  if (!brand) return json({ message: "Brand is required." }, 400);

  try {
    const response = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/brand_promo_codes?brand=eq.${encodeURIComponent(brand)}`,
      { method: "DELETE", headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" },
    );
    if (!response.ok) {
      console.error("Unable to delete brand promo code", await response.text());
      return json({ message: "Unable to delete promo code." }, 502);
    }
    return json({ deleted: brand });
  } catch (error) {
    console.error("Unexpected error while deleting brand promo code", error);
    return json({ message: "Unable to delete promo code." }, 500);
  }
}

export const PUT = withAdminAudit(putRoute, {
  action: "partner.brand-promo",
  targetType: "partner",
  targetId: (context) => String(auditBody(context).brand ?? ""),
  summary: (context) => `Code promo ${String(auditBody(context).brand ?? "")} enregistré`,
  after: (context) => {
    const body = auditBody(context);
    return { brand: body.brand, promoCode: body.promoCode, isActive: body.isActive, expiresAt: body.expiresAt ?? null };
  },
});

export const DELETE = withAdminAudit(deleteRoute, {
  action: "partner.brand-promo-delete",
  targetType: "partner",
  targetId: (context) => new URL(context.request.url).searchParams.get("brand"),
  summary: (context) => `Code promo ${new URL(context.request.url).searchParams.get("brand") ?? ""} supprimé`,
  after: () => null,
});
