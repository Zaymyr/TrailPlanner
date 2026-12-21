import { z } from "zod";

/**
 * Shared contract of the admin « Recalculer le D+/D- des GPX » maintenance action
 * (`POST /api/admin/race-catalog/gpx-elevation-recompute`).
 */

export const GPX_ELEVATION_RECOMPUTE_BATCH = 20;
/** Differences below this are rounding noise: the row is left untouched. */
export const GPX_ELEVATION_MIN_CHANGE_M = 1;

export const gpxElevationRecomputeBodySchema = z.object({
  dryRun: z.boolean().default(true),
  afterId: z.string().uuid().nullable().optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

const elevationPairSchema = z.object({ gainM: z.number().nullable(), lossM: z.number().nullable() });

export const gpxElevationRecomputeResponseSchema = z.object({
  dryRun: z.boolean(),
  processed: z.number(),
  changes: z.array(
    z.object({
      raceId: z.string(),
      name: z.string().nullable(),
      before: elevationPairSchema,
      after: z.object({ gainM: z.number(), lossM: z.number() }),
    })
  ),
  unchanged: z.number(),
  withoutElevation: z.number(),
  failures: z.array(z.object({ raceId: z.string(), name: z.string().nullable(), message: z.string() })),
  nextAfterId: z.string().nullable(),
});

export type GpxElevationRecomputeResponse = z.infer<typeof gpxElevationRecomputeResponseSchema>;
export type GpxElevationChange = GpxElevationRecomputeResponse["changes"][number];

export const needsElevationUpdate = (
  before: { gainM: number | null; lossM: number | null },
  after: { gainM: number; lossM: number }
) =>
  before.gainM === null ||
  before.lossM === null ||
  Math.abs(before.gainM - after.gainM) >= GPX_ELEVATION_MIN_CHANGE_M ||
  Math.abs(before.lossM - after.lossM) >= GPX_ELEVATION_MIN_CHANGE_M;
