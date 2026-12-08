import { NextResponse } from "next/server";
import { z } from "zod";

import { type PublicBrandPromo, publicBrandPromoSchema } from "../../../lib/brand-promos";
import { withSecurityHeaders } from "../../../lib/http";
import { serviceHeaders } from "../../../lib/organizer";
import { getSupabaseServiceConfig } from "../../../lib/supabase";

const rowSchema = z.object({
  brand: z.string(),
  promo_code: z.string(),
  discount_label: z.string().nullable(),
  description: z.string().nullable(),
  website_url: z.string(),
});

const jsonError = (message: string, status: number) =>
  withSecurityHeaders(NextResponse.json({ message }, { status }));

/** Active, non-expired partner brand promo codes shown in the product catalogs (web and mobile). */
export async function GET() {
  const serviceConfig = getSupabaseServiceConfig();
  if (!serviceConfig) return jsonError("Supabase configuration is missing.", 500);

  try {
    const now = encodeURIComponent(new Date().toISOString());
    const response = await fetch(
      `${serviceConfig.supabaseUrl}/rest/v1/brand_promo_codes?is_active=eq.true&or=(expires_at.is.null,expires_at.gt.${now})` +
        "&select=brand,promo_code,discount_label,description,website_url&order=brand.asc",
      { headers: serviceHeaders(serviceConfig, ""), cache: "no-store" },
    );
    if (!response.ok) return jsonError("Unable to load promo codes.", 502);

    const rows = z.array(rowSchema).parse(await response.json());
    const promos = rows.flatMap((row): PublicBrandPromo[] => {
      const parsed = publicBrandPromoSchema.safeParse({
        brand: row.brand,
        code: row.promo_code,
        discountLabel: row.discount_label,
        description: row.description,
        url: row.website_url,
      });
      return parsed.success ? [parsed.data] : [];
    });

    const result = withSecurityHeaders(NextResponse.json({ promos }));
    result.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    result.headers.set(
      "Vercel-CDN-Cache-Control",
      "public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400",
    );
    return result;
  } catch {
    return jsonError("Unable to load promo codes.", 502);
  }
}
