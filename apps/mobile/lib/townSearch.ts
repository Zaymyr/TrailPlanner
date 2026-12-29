import { fetchWithTimeout } from './fetchWithTimeout';
import { WEB_API_BASE_URL } from './webApi';

export const TOWN_SEARCH_MIN_LENGTH = 3;

export type TownSuggestion = { label: string; subtitle: string | null; lat: number; lng: number };

function toSuggestion(value: unknown): TownSuggestion | null {
  if (!value || typeof value !== 'object') return null;
  const { label, subtitle, lat, lng } = value as Record<string, unknown>;
  if (typeof label !== 'string' || !label.trim()) return null;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { label: label.trim(), subtitle: typeof subtitle === 'string' && subtitle.trim() ? subtitle.trim() : null, lat, lng };
}

/** Towns by name or postcode, from the same route as the web catalogue. Throws when it cannot answer. */
export async function searchTowns(query: string, signal?: AbortSignal): Promise<TownSuggestion[]> {
  const response = await fetchWithTimeout(
    `${WEB_API_BASE_URL}/api/location-search?kind=town&q=${encodeURIComponent(query.trim())}`,
    { signal },
  );
  if (!response.ok) throw new Error(`Town search failed (${response.status})`);
  const payload = (await response.json()) as { suggestions?: unknown };
  if (!Array.isArray(payload?.suggestions)) throw new Error('Town search returned no list');
  return payload.suggestions.map(toSuggestion).filter((town): town is TownSuggestion => town !== null);
}
