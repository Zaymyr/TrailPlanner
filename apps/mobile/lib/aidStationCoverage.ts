import type { GaugeMetric } from '../components/plan-form/GaugeArc';
import { getGaugeTolerance } from '../components/plan-form/metrics';

/**
 * Coverage state of one aid-station card in the plan workspace (Ravitos view).
 * Presentation only: it reads the gauge metrics the editor already computed
 * and never changes a target, a quantity or a timing.
 */
export type CoverageSeverity = 'ok' | 'warning' | 'danger';

/** `unprepared`: nothing has been distributed in the plan yet. */
export type AidStationCardStatus = CoverageSeverity | 'unprepared';

/** Per-metric tone: a metric missing more than its tolerance is off target. */
export type CoverageMetricTone = 'ok' | 'warning' | 'danger';

type CoverageMetric = Pick<GaugeMetric, 'key' | 'label' | 'unit' | 'current' | 'target' | 'ratio' | 'statusRatio'>;

/** Below this tolerant ratio a deficit is « Insuffisant », otherwise « À ajuster ». */
const DANGER_RATIO = 0.82;

function formatCoveragePair(metric: CoverageMetric) {
  if (metric.key === 'water') {
    const currentMl = Math.round(metric.current / 100) * 100;
    const targetMl = Math.round(metric.target / 100) * 100;
    return `${currentMl} / ${targetMl} ml eau`;
  }

  return `${Math.round(metric.current)} / ${Math.round(metric.target)} ${metric.unit} ${metric.label.toLowerCase()}`;
}

function listDeficits(metrics: readonly CoverageMetric[]) {
  return metrics
    .map((metric) => ({
      key: metric.key,
      label: metric.label,
      unit: metric.unit,
      ratio: metric.statusRatio ?? metric.ratio,
      missing: Math.max(0, metric.target - metric.current),
      tolerance: getGaugeTolerance(metric.key, metric.target),
    }))
    .filter((metric) => metric.missing > metric.tolerance);
}

/** Tone of each metric: `ok`, or the deficit's severity when it misses more than its tolerance. */
export function getCoverageMetricTones(metrics: readonly CoverageMetric[]): Record<GaugeMetric['key'], CoverageMetricTone> {
  const tones: Record<GaugeMetric['key'], CoverageMetricTone> = { carbs: 'ok', sodium: 'ok', water: 'ok' };
  listDeficits(metrics).forEach((deficit) => {
    tones[deficit.key] = deficit.ratio < DANGER_RATIO ? 'danger' : 'warning';
  });
  return tones;
}

/** Wristband label, title, guidance and chips of a prepared aid station. */
export function summarizeCoverage(metrics: readonly CoverageMetric[]) {
  const chips = metrics.map(formatCoveragePair);
  const deficits = listDeficits(metrics);

  const severity: CoverageSeverity = deficits.some((metric) => metric.ratio < DANGER_RATIO)
    ? 'danger'
    : deficits.some((metric) => metric.ratio < 1)
      ? 'warning'
      : 'ok';
  const title =
    severity === 'ok'
      ? 'Couvert jusqu’au prochain point utile'
      : severity === 'warning'
        ? 'Un peu juste pour tenir la suite'
        : 'Risque de manque avant recharge';
  const shortLabel = severity === 'ok' ? 'OK' : severity === 'warning' ? 'À ajuster' : 'Insuffisant';

  if (deficits.length === 0) {
    return {
      severity,
      title,
      shortLabel,
      detail: 'Ce que tu emportes ici suffit jusqu’au prochain point où tu peux recharger cette ressource.',
      action: 'Tu peux repartir comme ça.',
      chips,
    };
  }

  const topDeficit = [...deficits].sort((a, b) => b.missing - a.missing)[0];
  const deficitChips = deficits.slice(0, 2).map((metric) =>
    metric.key === 'water'
      ? `${Math.round(metric.missing / 100) * 100} ml manquants`
      : `${Math.round(metric.missing)} ${metric.unit} ${metric.label.toLowerCase()} manquants`,
  );

  let action = 'Ajoute un peu de ravitaillement avant de repartir.';
  if (topDeficit.key === 'carbs') {
    action =
      topDeficit.missing <= 30
        ? 'Ajoute 1 prise sucrée de plus pour éviter le déficit.'
        : 'Ajoute au moins 2 prises glucides avant de repartir.';
  } else if (topDeficit.key === 'water') {
    action =
      topDeficit.missing <= 300
        ? 'Ajoute un petit complément d’eau avant de repartir.'
        : 'Remplis au moins 500 ml de plus avant de repartir.';
  } else if (topDeficit.key === 'sodium') {
    action =
      topDeficit.missing <= 250
        ? 'Ajoute un peu de sodium pour sécuriser ce segment.'
        : 'Ajoute une source de sodium en plus avant de repartir.';
  }

  const detail =
    topDeficit.key === 'water'
      ? `Il manque environ ${Math.round(topDeficit.missing / 100) * 100} ml pour tenir jusqu’au prochain point d’eau.`
      : `Il manque environ ${Math.round(topDeficit.missing)} ${topDeficit.unit} de ${topDeficit.label.toLowerCase()} pour tenir jusqu’au prochain point solide.`;

  return { severity, title, shortLabel, detail, action, chips: [...chips, ...deficitChips] };
}

/**
 * State of a collapsed aid-station card: `unprepared` until products are
 * distributed (neutral card and gauges), then the coverage severity that the
 * wristband, the leading-edge blaze and the off-target gauge labels share.
 */
export function resolveAidStationCardState(metrics: readonly CoverageMetric[], prepared: boolean): {
  status: AidStationCardStatus;
  metricTones: Record<GaugeMetric['key'], CoverageMetricTone> | null;
} {
  if (!prepared) return { status: 'unprepared', metricTones: null };
  return { status: summarizeCoverage(metrics).severity, metricTones: getCoverageMetricTones(metrics) };
}
