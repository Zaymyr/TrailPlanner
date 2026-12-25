import { describe, expect, it, vi } from 'vitest';

import { readAllRowsById } from './pagedRead';

const page = (...ids: string[]) => ({ data: ids.map((id) => ({ id })), error: null });

describe('readAllRowsById', () => {
  it('reads until an empty page, resuming after the last id', async () => {
    const readPage = vi.fn()
      .mockResolvedValueOnce(page('a', 'b'))
      .mockResolvedValueOnce(page('c'))
      .mockResolvedValueOnce(page());

    await expect(readAllRowsById(readPage)).resolves.toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    expect(readPage.mock.calls).toEqual([[null], ['b'], ['c']]);
  });

  it('fails as a whole when a later page fails', async () => {
    const readPage = vi.fn()
      .mockResolvedValueOnce(page('a'))
      .mockResolvedValueOnce({ data: null, error: new Error('offline') });

    await expect(readAllRowsById(readPage)).rejects.toThrow('offline');
  });

  it('does not loop when the page does not advance', async () => {
    await expect(readAllRowsById(async () => page('a'))).rejects.toThrow('did not advance');
  });
});
