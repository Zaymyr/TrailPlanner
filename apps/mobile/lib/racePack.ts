import type { FavoriteRow, Product } from '../components/nutrition/types';
import type { ElevationPoint, PlanFormValues, PlanProduct } from '../components/plan-form/contracts';
import { distributeFavoriteProducts, hasDistributedSupplies } from './distributeProducts';
import { resolveSeasonAction, type SeasonItem } from './season';
import { RACE_PACK_CHECK_PREFIX } from './racebookGearItemKey';

/** Next race of the season, with what the quantities depend on. */
export type RacePackRace = {
  key: string;
  raceId: string | null;
  planId: string | null;
  title: string;
  date: string | null;
  /** The one answer missing before any quantity can be computed. */
  missing: 'pace' | 'distance' | null;
  /** Values of the plan, or of the plan that would be created; null while an answer is missing. */
  values: PlanFormValues | null;
  elevationProfile: ElevationPoint[];
};

export type RacePackItem = {
  productId: string;
  product: Product | null;
  quantity: number;
  startQuantity: number;
};

export type RacePack = {
  items: RacePackItem[];
  /** `plan`: the runner's own distribution. `favorites`: computed now, nothing is stored. */
  source: 'plan' | 'favorites';
};

/** The next dated race a plan can be made for; a race without distance or elevation is skipped. */
export function pickRacePackItem(upcoming: readonly SeasonItem[]): SeasonItem | null {
  return upcoming.find((item) => item.date !== null
    // A relay has no time for one runner: its quantities would be those of the whole course.
    && (item.plan !== null || item.time.kind !== 'unknown')
    && resolveSeasonAction(item) !== null) ?? null;
}

export function buildRacePack(
  race: Pick<RacePackRace, 'values' | 'elevationProfile'>,
  products: readonly Product[],
  favorites: readonly FavoriteRow[],
): RacePack | null {
  if (!race.values) return null;
  const productById = new Map([...products, ...favorites.map((favorite) => favorite.products)]
    .map((product) => [product.id, product] as const));
  const fromPlan = hasDistributedSupplies(race.values);
  const distribution = fromPlan ? race.values : distributeFavoriteProducts({
    values: race.values,
    elevationProfile: race.elevationProfile,
    products: [...productById.values()] as PlanProduct[],
    favoriteProductIds: new Set(favorites.map((favorite) => favorite.product_id)),
  });
  if (!distribution) return null;

  const items = new Map<string, RacePackItem>();
  const add = (supplies: PlanFormValues['startSupplies'] | undefined, atStart: boolean) => supplies?.forEach((supply) => {
    const quantity = Math.max(0, Math.floor(supply.quantity));
    if (!supply.productId || quantity === 0) return;
    const item = items.get(supply.productId)
      ?? { productId: supply.productId, product: productById.get(supply.productId) ?? null, quantity: 0, startQuantity: 0 };
    item.quantity += quantity;
    if (atStart) item.startQuantity += quantity;
    items.set(supply.productId, item);
  });
  add(distribution.startSupplies, true);
  distribution.aidStations.forEach((station) => {
    if (station.assistanceAllowed !== false) add(station.supplies, false);
  });
  if (items.size === 0) return null;

  return {
    items: [...items.values()].sort((left, right) => right.quantity - left.quantity
      || (left.product?.name ?? '').localeCompare(right.product?.name ?? '')),
    source: fromPlan ? 'plan' : 'favorites',
  };
}

/** The quantity is part of the key: a product ticked at 4 is to check again once the plan asks for 6. */
export function getRacePackCheckKey(item: Pick<RacePackItem, 'productId' | 'quantity'>) {
  return `${RACE_PACK_CHECK_PREFIX}${item.productId}:${item.quantity}`;
}
