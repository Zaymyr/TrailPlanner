import { z } from "zod";

/** Contract of `/api/race-estimate/cutoffs`: the published cutoffs of a race, then their margins for one runner. */
export const RACE_CUTOFFS_PATH = "/api/race-estimate/cutoffs";

export const raceCutoffsResponseSchema = z.object({
  startTime: z.string().nullable(),
  cutoffs: z.array(
    z.object({
      /** Null on the finish cutoff. */
      name: z.string().nullable(),
      distanceKm: z.number(),
      time: z.string(),
      dayOffset: z.number().nullable(),
    }),
  ),
});

export type RaceCutoffs = z.infer<typeof raceCutoffsResponseSchema>;
