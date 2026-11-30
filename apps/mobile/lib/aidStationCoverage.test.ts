import { describe, expect, it } from 'vitest';

import { getCoverageMetricTones, resolveAidStationCardState, summarizeCoverage } from './aidStationCoverage';

function metric(key: 'carbs' | 'sodium' | 'water', current: number, target: number) {
  const tolerance = key === 'carbs'
    ? Math.min(Math.max(10, target * 0.12), target * 0.35)
    : key === 'sodium'
      ? Math.min(Math.max(20, target * 0.18), target * 0.4)
      : Math.min(Math.max(150, target * 0.12), target * 0.45);
  const label = key === 'carbs' ? 'Glucides' : key === 'sodium' ? 'Sodium' : 'Eau';
  const unit = key === 'carbs' ? 'g' : key === 'sodium' ? 'mg' : 'ml';
  return {
    key,
    label,
    unit,
    current,
    target,
    ratio: target > 0 ? current / target : 0,
    statusRatio: target > 0 ? current / Math.max(1, target - tolerance) : 0,
  };
}

describe('aid-station coverage state', () => {
  it('keeps an unprepared plan neutral whatever the gauges say', () => {
    const metrics = [metric('carbs', 0, 120), metric('sodium', 0, 600), metric('water', 1500, 2400)];
    expect(resolveAidStationCardState(metrics, false)).toEqual({ status: 'unprepared', metricTones: null });
  });

  it('reports OK when every metric is within its tolerance', () => {
    const metrics = [metric('carbs', 118, 120), metric('sodium', 600, 600), metric('water', 1500, 1500)];
    const state = resolveAidStationCardState(metrics, true);
    expect(state.status).toBe('ok');
    expect(state.metricTones).toEqual({ carbs: 'ok', sodium: 'ok', water: 'ok' });
    expect(summarizeCoverage(metrics)).toMatchObject({ shortLabel: 'OK', title: 'Couvert jusqu’au prochain point utile' });
  });

  it('flags only the off-target metric, with the severity of its deficit', () => {
    const metrics = [metric('carbs', 120, 120), metric('sodium', 600, 600), metric('water', 1000, 2400)];
    const state = resolveAidStationCardState(metrics, true);
    expect(state.status).toBe('danger');
    expect(state.metricTones).toEqual({ carbs: 'ok', sodium: 'ok', water: 'danger' });
    expect(summarizeCoverage(metrics)).toMatchObject({ shortLabel: 'Insuffisant', title: 'Risque de manque avant recharge' });
  });

  it('uses « À ajuster » for a small deficit', () => {
    const metrics = [metric('carbs', 90, 120), metric('sodium', 600, 600), metric('water', 1500, 1500)];
    expect(getCoverageMetricTones(metrics)).toEqual({ carbs: 'warning', sodium: 'ok', water: 'ok' });
    expect(summarizeCoverage(metrics)).toMatchObject({ severity: 'warning', shortLabel: 'À ajuster' });
  });

  it('ignores a metric without a target', () => {
    const metrics = [metric('carbs', 0, 0), metric('sodium', 0, 0), metric('water', 1500, 0)];
    expect(resolveAidStationCardState(metrics, true).status).toBe('ok');
  });
});
