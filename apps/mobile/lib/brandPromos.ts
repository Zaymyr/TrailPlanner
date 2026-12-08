import { fetchWithTimeout } from './fetchWithTimeout';
import { WEB_API_BASE_URL } from './webApi';

/** Active partner brand promo code, as returned by GET /api/brand-promos. */
export type BrandPromo = {
  brand: string;
  code: string;
  discountLabel: string | null;
  description: string | null;
  url: string;
};

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalString = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

export function normalizeBrandKey(brand: string | null | undefined) {
  return (brand ?? '').trim().toLocaleLowerCase('fr');
}

export function normalizeBrandPromos(value: unknown): BrandPromo[] {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { promos?: unknown }).promos)) return [];
  const seen = new Set<string>();
  return (value as { promos: unknown[] }).promos.flatMap((candidate) => {
    if (!candidate || typeof candidate !== 'object') return [];
    const row = candidate as Record<string, unknown>;
    const brand = optionalString(row.brand);
    const code = optionalString(row.code);
    if (!brand || !code || !isHttpsUrl(row.url)) return [];
    const key = normalizeBrandKey(brand);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{
      brand,
      code,
      discountLabel: optionalString(row.discountLabel),
      description: optionalString(row.description),
      url: row.url,
    }];
  });
}

export function indexBrandPromos(promos: BrandPromo[]) {
  return new Map(promos.map((promo) => [normalizeBrandKey(promo.brand), promo]));
}

export function findBrandPromo(index: Map<string, BrandPromo>, brand: string | null | undefined) {
  const key = normalizeBrandKey(brand);
  return key ? index.get(key) ?? null : null;
}

/** Never throws: a failure means "no promo code" so the catalog keeps working. */
export async function fetchBrandPromos(): Promise<BrandPromo[]> {
  try {
    const response = await fetchWithTimeout(`${WEB_API_BASE_URL}/api/brand-promos`);
    if (!response.ok) return [];
    return normalizeBrandPromos(await response.json().catch(() => null));
  } catch {
    return [];
  }
}
