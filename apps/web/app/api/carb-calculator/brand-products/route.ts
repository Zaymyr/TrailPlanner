import { NextResponse } from "next/server";
import { z } from "zod";

import {
  CARB_BRAND_FUEL_TYPES,
  CARB_BRAND_PARAM,
  type CarbBrandProduct,
  type CarbBrandProductsResponse,
  parseBrandParam,
  toSafeHttpsUrl,
} from "../../../../lib/carb-calculator-brand";
import { withSecurityHeaders } from "../../../../lib/http";
import { serviceHeaders } from "../../../../lib/organizer";
import { getSupabaseServiceConfig } from "../../../../lib/supabase";

const rowSchema = z.object({
  slug: z.string(),
  name: z.string(),
  brand: z.string(),
  fuel_type: z.enum(CARB_BRAND_FUEL_TYPES),
  carbs_g: z.coerce.number(),
  product_url: z.string().nullable(),
  image_url: z.string().nullable(),
});

const jsonError = (message: string, status: number) =>
  withSecurityHeaders(NextResponse.json({ message }, { status }));

/**
 * Official catalog gels, bars and drink mixes of one brand, for the embeddable carb calculator.
 * Without `?marque=` it only lists the brands that have such products. The brand is matched in
 * memory (case-insensitive), so the query string never reaches the database filter.
 */
export async function GET(request: Request) {
  const serviceConfig = getSupabaseServiceConfig();
  if (!serviceConfig) return jsonError("Supabase configuration is missing.", 500);

  const requestedBrand = parseBrandParam(new URL(request.url).searchParams.get(CARB_BRAND_PARAM));

  try {
    const response = await fetch(
      `${serviceConfig.supabaseUrl}/rest/v1/products?is_live=eq.true&is_archived=eq.false&is_official=eq.true` +
        `&brand=not.is.null&carbs_g=gt.0&fuel_type=in.(${CARB_BRAND_FUEL_TYPES.join(",")})` +
        "&select=slug,name,brand,fuel_type,carbs_g,product_url,image_url&order=name.asc&limit=1000",
      { headers: serviceHeaders(serviceConfig, ""), cache: "no-store" },
    );
    if (!response.ok) return jsonError("Unable to load products.", 502);

    const rows = z.array(rowSchema).parse(await response.json());
    const brands = [...new Set(rows.map((row) => row.brand))].sort((a, b) => a.localeCompare(b, "fr"));
    const brand = requestedBrand
      ? (brands.find((candidate) => candidate.toLowerCase() === requestedBrand.toLowerCase()) ?? null)
      : null;
    const products: CarbBrandProduct[] = brand
      ? rows
          .filter((row) => row.brand === brand)
          .map((row) => ({
            slug: row.slug,
            name: row.name,
            fuelType: row.fuel_type,
            carbsGrams: row.carbs_g,
            url: toSafeHttpsUrl(row.product_url),
            imageUrl: toSafeHttpsUrl(row.image_url),
          }))
      : [];

    const body: CarbBrandProductsResponse = { brands, brand, products };
    const result = withSecurityHeaders(NextResponse.json(body));
    result.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    result.headers.set(
      "Vercel-CDN-Cache-Control",
      "public, max-age=300, stale-while-revalidate=3600, stale-if-error=86400",
    );
    return result;
  } catch {
    return jsonError("Unable to load products.", 502);
  }
}
