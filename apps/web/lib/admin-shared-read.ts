import { unstable_cache } from "next/cache";

/**
 * Short-lived sharing of the admin console's heavy reads. One opening of /admin calls the overview,
 * the inbox and its counters at once; each SQL function is fast alone but they slow each other down
 * up to the 8 s statement timeout. Callers must have authorized the request first, and a key never
 * holds a token or a service key. Failures are never kept.
 */

type Entry = { expiresAt: number; value: Promise<unknown> };
const entries = new Map<string, Entry>();

/** Same result for concurrent and close calls of one server instance (nothing leaves its memory). */
export const shareInMemory = <T>(key: string, ttlMs: number, load: () => Promise<T>, nowMs = Date.now()): Promise<T> => {
  for (const [entryKey, entry] of entries) if (entry.expiresAt <= nowMs) entries.delete(entryKey);
  const current = entries.get(key);
  if (current) return current.value as Promise<T>;

  const value = load();
  const entry: Entry = { expiresAt: nowMs + ttlMs, value };
  entries.set(key, entry);
  value.catch(() => {
    if (entries.get(key) === entry) entries.delete(key);
  });
  return value;
};

/**
 * Also shared between server instances, through the Next.js data cache: only for values without
 * personal data. The time slot is part of the key because `unstable_cache` serves an expired value
 * once before refreshing it, which would show the health of the last visit, possibly days old.
 */
export const shareAcrossInstances = <T>(key: string, ttlMs: number, load: () => Promise<T>, nowMs = Date.now()): Promise<T> => {
  const slot = String(Math.floor(nowMs / ttlMs));
  return shareInMemory(key, ttlMs, unstable_cache(load, ["admin-shared-read", key, slot], { revalidate: Math.ceil(ttlMs / 1000) }), nowMs);
};

export const clearAdminSharedReads = () => entries.clear();
