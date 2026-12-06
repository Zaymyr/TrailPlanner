import { addMinutes, formatCheckpointTime, formatClock, type PlanSummaryCheckpoint } from './planSummary';

/** A summary checkpoint and a form station at the same index must agree on the km within this. */
const STATION_MATCH_TOLERANCE_KM = 0.05;

/**
 * Passage time label of each plan station, by its index in the plan form's `aidStations`, for the
 * Ravitos cards of the plan. Same clocks as the recap (`formatCheckpointTime`): « 08:42 · +2h42 »
 * with a known departure, « +2h42 » without. The start card shows the departure clock alone and
 * nothing while the departure is unknown. A checkpoint whose km no longer matches the station at
 * its index (the summary lags one edit behind the form) is skipped rather than mislabelled.
 */
export function buildPlanStationPassageLabels(
  checkpoints: readonly PlanSummaryCheckpoint[],
  stations: readonly { distanceKm: number }[],
  departureTime: Date | null,
): Map<number, string> {
  const labels = new Map<number, string>();
  for (const checkpoint of checkpoints) {
    const station = stations[checkpoint.index];
    if (!station || !Number.isFinite(checkpoint.arrivalMinute)) continue;
    if (Math.abs(station.distanceKm - checkpoint.distanceKm) > STATION_MATCH_TOLERANCE_KM) continue;
    if (checkpoint.isStart) {
      if (departureTime) labels.set(checkpoint.index, formatClock(addMinutes(departureTime, checkpoint.arrivalMinute)));
      continue;
    }
    labels.set(checkpoint.index, formatCheckpointTime(checkpoint, departureTime));
  }
  return labels;
}
