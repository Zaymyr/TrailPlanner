import { DEFAULT_PLAN_VALUES, type PlanFormValues } from '../components/plan-form/contracts';

export type UserPlanDefaultsProfile = {
  water_bag_liters?: number | null;
  comfortable_flat_pace_min_per_km?: number | null;
  default_carbs_g_per_hour?: number | null;
  default_water_ml_per_hour?: number | null;
  default_sodium_mg_per_hour?: number | null;
};

/** Values of a new plan: the app defaults, replaced by what the runner saved in the profile. */
export function buildDefaultPlanValues(profileDefaults: UserPlanDefaultsProfile | null | undefined): PlanFormValues {
  const nextValues: PlanFormValues = {
    ...DEFAULT_PLAN_VALUES,
  };

  const comfortableFlatPaceMinPerKm = profileDefaults?.comfortable_flat_pace_min_per_km;
  if (typeof profileDefaults?.water_bag_liters === 'number' && Number.isFinite(profileDefaults.water_bag_liters) && profileDefaults.water_bag_liters >= 0) nextValues.waterBagLiters = profileDefaults.water_bag_liters;
  if (
    typeof comfortableFlatPaceMinPerKm === 'number' &&
    Number.isFinite(comfortableFlatPaceMinPerKm) &&
    comfortableFlatPaceMinPerKm > 0
  ) {
    const totalSeconds = Math.round(comfortableFlatPaceMinPerKm * 60);
    nextValues.paceType = 'pace';
    nextValues.paceMinutes = Math.floor(totalSeconds / 60);
    nextValues.paceSeconds = totalSeconds % 60;
    nextValues.speedKph = Number((60 / comfortableFlatPaceMinPerKm).toFixed(1));
  }

  if (
    typeof profileDefaults?.default_carbs_g_per_hour === 'number' &&
    Number.isFinite(profileDefaults.default_carbs_g_per_hour) &&
    profileDefaults.default_carbs_g_per_hour >= 0
  ) {
    nextValues.targetIntakePerHour = profileDefaults.default_carbs_g_per_hour;
  }

  if (
    typeof profileDefaults?.default_water_ml_per_hour === 'number' &&
    Number.isFinite(profileDefaults.default_water_ml_per_hour) &&
    profileDefaults.default_water_ml_per_hour >= 0
  ) {
    nextValues.waterIntakePerHour = profileDefaults.default_water_ml_per_hour;
  }

  if (
    typeof profileDefaults?.default_sodium_mg_per_hour === 'number' &&
    Number.isFinite(profileDefaults.default_sodium_mg_per_hour) &&
    profileDefaults.default_sodium_mg_per_hour >= 0
  ) {
    nextValues.sodiumIntakePerHour = profileDefaults.default_sodium_mg_per_hour;
  }

  return nextValues;
}
