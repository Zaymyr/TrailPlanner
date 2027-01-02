import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));

import type { FavoriteRow, Product } from '../components/nutrition/types';
import { DEFAULT_PLAN_VALUES, type PlanFormValues, type Supply } from '../components/plan-form/contracts';
import { buildInitialPlanValues } from '../components/plan-form/helpers';
import { distributeFavoriteProducts, hasDistributedSupplies } from './distributeProducts';
import { buildRacePack, getRacePackCheckKey, pickRacePackItem } from './racePack';
import type { SeasonItem } from './season';

const product = (id: string, fuel_type: Product['fuel_type'], carbs_g: number, sodium_mg: number): Product => ({
  id, name: id, fuel_type, carbs_g, sodium_mg, calories_kcal: 100,
});
const PRODUCTS = [
  product('drink', 'drink_mix', 30, 311),
  product('gel', 'gel', 31, 51),
  product('bar', 'bar', 28, 10),
  product('other', 'gel', 25, 20),
];
const favorites = (...ids: string[]): FavoriteRow[] => ids.map((id) => ({
  product_id: id,
  products: PRODUCTS.find((entry) => entry.id === id) as Product,
}));

function plan(stations: number[], supplies: Supply[][] = [], startSupplies: Supply[] = []): PlanFormValues {
  return buildInitialPlanValues({
    ...DEFAULT_PLAN_VALUES,
    raceDistanceKm: 53,
    elevationGain: 2100,
    paceMinutes: 6,
    startSupplies,
    aidStations: stations.map((distanceKm, index) => ({
      name: `R${index + 1}`, distanceKm, waterRefill: true, supplies: supplies[index] ?? [],
    })),
  });
}

describe('buildRacePack', () => {
  it('totals exactly what the automatic distribution puts in the plan', () => {
    const values = plan([10, 20, 31, 37, 46]);
    const pack = buildRacePack({ values, elevationProfile: [] }, PRODUCTS, favorites('drink', 'gel', 'bar'));
    const distribution = distributeFavoriteProducts({
      values, products: PRODUCTS as never, favoriteProductIds: new Set(['drink', 'gel', 'bar']),
    });
    const total = [distribution!.startSupplies, ...distribution!.aidStations.map((station) => station.supplies ?? [])]
      .flat().reduce((sum, supply) => sum + supply.quantity, 0);

    expect(pack?.source).toBe('favorites');
    expect(pack?.items.reduce((sum, item) => sum + item.quantity, 0)).toBe(total);
    expect(pack?.items.map((item) => item.productId)).not.toContain('other');
    expect(distribution!.aidStations[1].supplies?.length).toBeGreaterThan(0);
  });

  it('keeps the distribution of the runner, whatever the favorites', () => {
    const values = plan([10, 20], [[{ productId: 'other', quantity: 2 }]], [{ productId: 'other', quantity: 1 }, { productId: 'gone', quantity: 1 }]);
    const pack = buildRacePack({ values, elevationProfile: [] }, PRODUCTS, favorites('gel'));

    expect(pack?.source).toBe('plan');
    expect(pack?.items).toMatchObject([
      { productId: 'other', quantity: 3, startQuantity: 1 },
      { productId: 'gone', quantity: 1, startQuantity: 1, product: null },
    ]);
  });

  it('has nothing to say without favorites or without values', () => {
    expect(buildRacePack({ values: plan([10]), elevationProfile: [] }, PRODUCTS, [])).toBeNull();
    expect(buildRacePack({ values: null, elevationProfile: [] }, PRODUCTS, favorites('gel'))).toBeNull();
  });

  it('stays fast on a long ultra', () => {
    const values = { ...plan(Array.from({ length: 20 }, (_, index) => (index + 1) * 8)), raceDistanceKm: 170, elevationGain: 10000 };
    const start = performance.now();
    buildRacePack({ values, elevationProfile: [] }, PRODUCTS, favorites('drink', 'gel', 'bar', 'other'));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('pickRacePackItem', () => {
  const item = (patch: Partial<SeasonItem>) => ({
    date: '2027-03-14', plan: null, isPast: false, isInCatalog: true, raceId: 'race', distanceKm: 53, elevationGainM: 2100,
    time: { kind: 'estimate', minutes: 400 }, ...patch,
  }) as SeasonItem;

  it('takes the first race a plan can be made for', () => {
    const unknown = item({ key: 'unknown', time: { kind: 'unknown' } });
    const undated = item({ key: 'undated', date: null });
    const pace = item({ key: 'pace', time: { kind: 'missing-pace' } });
    expect(pickRacePackItem([unknown, undated, pace, item({ key: 'later' })])?.key).toBe('pace');
    expect(pickRacePackItem([unknown])).toBeNull();
  });
});

it('asks to check a product again when its quantity changes', () => {
  expect(getRacePackCheckKey({ productId: 'gel', quantity: 4 })).not.toBe(getRacePackCheckKey({ productId: 'gel', quantity: 6 }));
  expect(hasDistributedSupplies(plan([10]))).toBe(false);
});
