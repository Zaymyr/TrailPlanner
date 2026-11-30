import React from 'react';
import { View } from 'react-native';
import { GaugeArc, type GaugeLabelTone, type GaugeMetric } from './GaugeArc';
import { styles } from './styles';

type LabelTones = Partial<Record<GaugeMetric['key'], GaugeLabelTone>> | null;

type Props = {
  metrics: GaugeMetric[];
  compact?: boolean;
  formatGaugeValue: (metric: GaugeMetric, value: number) => string;
  getGaugeColor: (key: GaugeMetric['key'], ratio: number) => string;
  animateSignal?: number;
  /** Nothing distributed yet: every ring is drawn as a neutral track. */
  neutral?: boolean;
  /** Tone of each metric's name in the compact row (off-target names are emphasized). */
  labelTones?: LabelTones;
};

function sameLabelTones(prev: LabelTones | undefined, next: LabelTones | undefined) {
  return (['carbs', 'sodium', 'water'] as const).every((key) => (prev?.[key] ?? 'ok') === (next?.[key] ?? 'ok'));
}

export const GaugesRow = React.memo(function GaugesRow({
  metrics,
  compact = false,
  formatGaugeValue,
  getGaugeColor,
  animateSignal = 0,
  neutral = false,
  labelTones = null,
}: Props) {
  return (
    <View style={compact ? styles.gaugesRowCompact : styles.gaugesRow}>
      {metrics.map((metric) => (
        <GaugeArc
          key={metric.key}
          metric={metric}
          formatGaugeValue={formatGaugeValue}
          getGaugeColor={getGaugeColor}
          compact={compact}
          animateSignal={animateSignal}
          neutral={neutral}
          labelTone={labelTones?.[metric.key] ?? 'ok'}
        />
      ))}
    </View>
  );
}, (prev, next) => {
  if (
    prev.compact !== next.compact ||
    prev.animateSignal !== next.animateSignal ||
    prev.formatGaugeValue !== next.formatGaugeValue ||
    prev.getGaugeColor !== next.getGaugeColor ||
    prev.neutral !== next.neutral ||
    !sameLabelTones(prev.labelTones, next.labelTones) ||
    prev.metrics.length !== next.metrics.length
  ) {
    return false;
  }

  return prev.metrics.every((metric, index) => {
    const nextMetric = next.metrics[index];
    return (
      metric.key === nextMetric.key &&
      metric.label === nextMetric.label &&
      metric.current === nextMetric.current &&
      metric.target === nextMetric.target &&
      metric.ratio === nextMetric.ratio &&
      metric.statusRatio === nextMetric.statusRatio
    );
  });
});
