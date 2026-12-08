import { describe, expect, it } from 'vitest';

import {
  clampPowderDoseGrams,
  getPowderDoseRatio,
  isDosableByWeight,
  resolvePowderDoseGrams,
  sanitizePowderDoses,
  setPowderDose,
} from '../../../packages/shared/src/plan-timeline/powder-dosing';
import type { PlanProduct } from '../components/plan-form/contracts';
import { buildPersistedPlannerValues } from './planPersistence';
import { applyPlanProductPowderDoses } from './powderDosing';
import { buildLiveRaceSections, normalizeStoredPlanValues, type StoredRacePlan } from './raceLivePlan';

const drinkMix: PlanProduct = {
  id: 'mix',
  name: 'Drink mix 160',
  fuel_type: 'drink_mix',
  carbs_g: 40,
  sodium_mg: 200,
  calories_kcal: 160,
  serving_size_g: 50,
};
const gel: PlanProduct = {
  id: 'gel',
  name: 'Gel',
  fuel_type: 'gel',
  carbs_g: 25,
  sodium_mg: 50,
  calories_kcal: 100,
  serving_size_g: 40,
};
const unknownServingMix: PlanProduct = { ...drinkMix, id: 'mix-no-serving', serving_size_g: null };

describe('powder dosing rule', () => {
  it('only doses powders whose label serving weight is known', () => {
    expect(isDosableByWeight('drink_mix', 50)).toBe(true);
    expect(isDosableByWeight('electrolyte', 10)).toBe(true);
    expect(isDosableByWeight('gel', 40)).toBe(false);
    expect(isDosableByWeight('drink_mix', null)).toBe(false);
    expect(isDosableByWeight('drink_mix', 0)).toBe(false);
  });

  it('falls back to the label serving and clamps doses to 0.25x..3x', () => {
    expect(resolvePowderDoseGrams('mix', 'drink_mix', 50, undefined)).toBe(50);
    expect(resolvePowderDoseGrams('mix', 'drink_mix', 50, { mix: 60 })).toBe(60);
    expect(clampPowderDoseGrams(2, 50)).toBe(13);
    expect(clampPowderDoseGrams(500, 50)).toBe(150);
    expect(getPowderDoseRatio('mix', 'drink_mix', 50, { mix: 75 })).toBe(1.5);
    expect(getPowderDoseRatio('gel', 'gel', 40, { gel: 80 })).toBe(1);
  });

  it('stores only doses that differ from the label serving', () => {
    expect(setPowderDose(undefined, 'mix', 60, 50)).toEqual({ mix: 60 });
    expect(setPowderDose({ mix: 60 }, 'mix', 50, 50)).toBeUndefined();
    expect(setPowderDose({ mix: 60, other: 30 }, 'mix', null, 50)).toEqual({ other: 30 });
    expect(sanitizePowderDoses({ mix: '60', bad: -1, nan: Number.NaN })).toEqual({ mix: 60 });
    expect(sanitizePowderDoses([])).toBeUndefined();
  });
});

describe('applyPlanProductPowderDoses', () => {
  const productMap = { mix: drinkMix, gel, 'mix-no-serving': unknownServingMix };

  it('scales every nutrient of a dosed powder and leaves the rest untouched', () => {
    const dosed = applyPlanProductPowderDoses(productMap, { mix: 60, gel: 80, 'mix-no-serving': 60 });
    expect(dosed.mix).toMatchObject({ carbs_g: 48, sodium_mg: 240, calories_kcal: 192, applied_powder_dose_g: 60 });
    expect(dosed.gel).toBe(gel);
    expect(dosed['mix-no-serving']).toBe(unknownServingMix);
  });

  it('returns the same map without doses and never scales twice', () => {
    expect(applyPlanProductPowderDoses(productMap, undefined)).toBe(productMap);
    const once = applyPlanProductPowderDoses(productMap, { mix: 25 });
    const twice = applyPlanProductPowderDoses(once, { mix: 25 });
    expect(twice.mix.carbs_g).toBe(20);
  });
});

describe('powder doses through stored plans', () => {
  const plan: StoredRacePlan = {
    id: 'plan',
    name: 'Plan',
    updatedAt: '2026-12-08T00:00:00Z',
    raceDistanceKm: 20,
    elevationGainM: 0,
    targetCarbsPerHour: 60,
    targetWaterPerHour: 500,
    targetSodiumPerHour: 400,
    plannerValues: {
      raceDistanceKm: 20,
      paceType: 'pace',
      paceMinutes: 6,
      paceSeconds: 0,
      waterBagLiters: 1.5,
      startSupplies: [{ productId: 'mix', quantity: 2 }],
      aidStations: [],
      powderDoses: { mix: 75 },
    },
  };

  it('keeps the doses on read and on save', () => {
    const values = normalizeStoredPlanValues(plan);
    expect(values.powderDoses).toEqual({ mix: 75 });
    expect(buildPersistedPlannerValues(values).powderDoses).toEqual({ mix: 75 });
    expect('powderDoses' in buildPersistedPlannerValues({ ...values, powderDoses: undefined })).toBe(false);
  });

  it('feeds dosed nutrients to the live sections', () => {
    const carbsOf = (doses?: Record<string, number>) =>
      buildLiveRaceSections({ ...plan, plannerValues: { ...plan.plannerValues, powderDoses: doses } }, { mix: drinkMix })
        .flatMap((section) => section.timeline)
        .reduce((sum, item) => sum + (item.carbsGrams ?? 0), 0);

    const labelCarbs = carbsOf(undefined);
    const dosedCarbs = carbsOf({ mix: 75 });
    expect(labelCarbs).toBeGreaterThan(0);
    expect(dosedCarbs).toBeGreaterThan(labelCarbs);
  });
});
