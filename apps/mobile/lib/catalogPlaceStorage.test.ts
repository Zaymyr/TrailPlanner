import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => { store.set(key, value); },
    removeItem: async (key: string) => { store.delete(key); },
  },
}));

import { readCatalogPlace, saveCatalogPlace } from './catalogPlaceStorage';

const place = { label: 'Annecy', lat: 45.9, lng: 6.13, radiusKm: 50 } as const;

describe('catalog place storage', () => {
  beforeEach(() => store.clear());

  it('restores the last place, then forgets it', async () => {
    expect(await readCatalogPlace()).toBeNull();
    await saveCatalogPlace(place);
    expect(await readCatalogPlace()).toEqual(place);
    await saveCatalogPlace(null);
    expect(await readCatalogPlace()).toBeNull();
  });

  it('ignores a damaged value', async () => {
    store.set('pace.catalogPlace.v1', '{"label":"Annecy"');
    expect(await readCatalogPlace()).toBeNull();
    store.set('pace.catalogPlace.v1', '{"label":"Annecy","lat":"x"}');
    expect(await readCatalogPlace()).toBeNull();
  });
});
