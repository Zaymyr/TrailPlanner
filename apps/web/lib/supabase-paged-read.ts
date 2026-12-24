/**
 * PostgREST silently truncates a list to the project's "Max rows" setting
 * (1,000 by default on Supabase): no error, no flag. Every read of a table that
 * can outgrow it (races, race_events) must go through `readAllRowsById`.
 */
export const PAGED_READ_SIZE = 500;

/** Safety net against an endless loop; far above any realistic catalogue. */
const MAX_PAGES = 200;

/** PostgREST parameters of one page: rows ordered by id, strictly after the last id already read. */
export const pagedReadParams = (afterId: string | null, pageSize: number = PAGED_READ_SIZE) =>
  `order=id.asc&limit=${pageSize}${afterId ? `&id=gt.${encodeURIComponent(afterId)}` : ""}`;

/**
 * Reads every row, page after page, until an empty page.
 *
 * - Keyset pagination on `id` rather than offsets: a row added or removed
 *   between two pages (or two cached pages of different ages) can neither
 *   duplicate nor skip another row.
 * - A short page is not the end: the server cap may be lower than the page size.
 * - All or nothing: `readPage` must throw on failure, never return a partial page.
 */
export async function readAllRowsById<T extends { id: string }>(
  readPage: (afterId: string | null) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId: string | null = null;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const pageRows: T[] = await readPage(afterId);
    const lastId = pageRows.at(-1)?.id;
    if (!lastId) return rows;
    if (lastId === afterId) throw new Error("Paged read did not advance");
    rows.push(...pageRows);
    afterId = lastId;
  }

  throw new Error(`Paged read exceeded ${MAX_PAGES} pages`);
}

/** Splits ids so an `id=in.(…)` filter keeps a reasonable URL length. */
export const chunkIds = (ids: string[], size = 100): string[][] =>
  Array.from({ length: Math.ceil(ids.length / size) }, (_, index) => ids.slice(index * size, (index + 1) * size));
