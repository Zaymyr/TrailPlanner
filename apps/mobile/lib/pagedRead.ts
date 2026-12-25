export const PAGED_READ_SIZE = 500;

type PageResult<T> = { data: T[] | null; error: unknown };

/**
 * Reads a whole list whose size can exceed the 1,000 rows Supabase returns at
 * most per request. `readPage` must order by `id` and, when `afterId` is set,
 * return only the rows after it. Stops on an empty page and throws when any
 * page fails, so a partial list is never shown as complete.
 */
export async function readAllRowsById<T extends { id: string }>(
  readPage: (afterId: string | null) => PromiseLike<PageResult<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId: string | null = null;
  for (;;) {
    const { data, error }: PageResult<T> = await readPage(afterId);
    if (error) throw error;
    if (!data || data.length === 0) return rows;
    const lastId: string = data[data.length - 1].id;
    if (afterId !== null && lastId <= afterId) throw new Error('Paged read did not advance');
    rows.push(...data);
    afterId = lastId;
  }
}
