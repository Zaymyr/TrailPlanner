import AsyncStorage from '@react-native-async-storage/async-storage';

import { toCatalogPlace, type CatalogPlace } from './catalogPlace';

/** Kept on the device only: the town never reaches the account or the analytics. */
const STORAGE_KEY = 'pace.catalogPlace.v1';

export async function readCatalogPlace(): Promise<CatalogPlace | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? toCatalogPlace(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export async function saveCatalogPlace(place: CatalogPlace | null): Promise<void> {
  try {
    if (place) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(place));
    else await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Losing it only means choosing the town again next time.
  }
}
