import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchTowns } from './townSearch';

const respond = (body: unknown, status = 200) => {
  const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('searchTowns', () => {
  it('asks for towns and drops malformed suggestions', async () => {
    const fetchMock = respond({
      suggestions: [
        { label: 'Annecy', subtitle: 'Haute-Savoie', lat: 45.9, lng: 6.13, googleMapsUrl: 'x' },
        { label: 'Nowhere', lat: '45', lng: 6 },
        null,
      ],
    });
    expect(await searchTowns(' Saint Jean ')).toEqual([{ label: 'Annecy', subtitle: 'Haute-Savoie', lat: 45.9, lng: 6.13 }]);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/location-search?kind=town&q=Saint%20Jean');
  });

  it('throws on an error or an unexpected answer', async () => {
    respond({ suggestions: [] }, 502);
    await expect(searchTowns('Annecy')).rejects.toThrow('502');
    respond({});
    await expect(searchTowns('Annecy')).rejects.toThrow();
  });
});
