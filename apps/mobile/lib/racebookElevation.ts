/**
 * Elevation loss shown in the RaceBook hero. `races.elevation_loss_m` is
 * `numeric not null default 0`, so a format whose descent was never entered
 * reads 0 even though it climbs: a 15 km loop with 120 m of D+ cannot descend
 * 0 m. Treat that as "unknown" and show a dash instead of a false "0 m".
 * The stored data is not corrected here.
 */
export function resolveElevationLossM(lossM: number | null, gainM: number | null): number | null {
  if (lossM === null || !Number.isFinite(lossM)) return null;
  if (lossM <= 0 && gainM !== null && gainM > 0) return null;
  return lossM;
}
