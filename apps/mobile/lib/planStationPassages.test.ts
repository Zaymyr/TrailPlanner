import { describe, expect, it } from 'vitest';

import { buildPlanStationPassageLabels } from './planStationPassages';
import type { PlanSummaryCheckpoint } from './planSummary';

const checkpoint = (index: number, distanceKm: number, arrivalMinute: number, overrides: Partial<PlanSummaryCheckpoint> = {}): PlanSummaryCheckpoint => ({
  index,
  sourceAidStationId: null,
  name: `P${index}`,
  distanceKm,
  isStart: false,
  isFinish: false,
  arrivalMinute,
  pauseMinutes: 0,
  supplies: [],
  assistanceState: 'available',
  waterState: 'refill',
  solidState: 'available',
  ...overrides,
});

const checkpoints = [
  checkpoint(0, 0, 0, { isStart: true }),
  checkpoint(1, 12, 162),
  checkpoint(2, 25.5, 305.4),
  checkpoint(3, 60, 730, { isFinish: true }),
];
const stations = [{ distanceKm: 0 }, { distanceKm: 12 }, { distanceKm: 25.5 }, { distanceKm: 60 }];

describe('buildPlanStationPassageLabels', () => {
  it('shows the recap clocks from a known departure, and the departure clock alone on the start card', () => {
    const departure = new Date(2026, 11, 6, 6, 0, 0, 0);
    const labels = buildPlanStationPassageLabels(checkpoints, stations, departure);
    expect(labels.get(0)).toBe('06:00');
    expect(labels.get(1)).toBe('08:42 · +2h42');
    expect(labels.get(2)).toBe('11:05 · +5h05');
    expect(labels.get(3)).toBe('18:10 · +12h10');
  });

  it('falls back to the elapsed time without a known departure, with nothing on the start card', () => {
    const labels = buildPlanStationPassageLabels(checkpoints, stations, null);
    expect(labels.has(0)).toBe(false);
    expect(labels.get(1)).toBe('+2h42');
    expect(labels.get(3)).toBe('+12h10');
  });

  it('skips a checkpoint that no longer matches the station at its index', () => {
    // The form just gained a station at km 8: the summary still describes the previous list.
    const edited = [{ distanceKm: 0 }, { distanceKm: 8 }, { distanceKm: 12 }, { distanceKm: 25.5 }, { distanceKm: 60 }];
    const labels = buildPlanStationPassageLabels(checkpoints, edited, null);
    expect([...labels.keys()]).toEqual([]);
    expect(buildPlanStationPassageLabels(checkpoints, stations.slice(0, 2), null).has(2)).toBe(false);
  });
});
