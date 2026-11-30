import { View } from 'react-native';
import { summarizeCoverage } from '../../lib/aidStationCoverage';
import { StatusPill } from '../themed/StatusPill';
import { Text } from '../themed/Text';
import type { GaugeMetric } from './GaugeArc';
import type { PlanTarget, SectionSummary, SectionTarget } from './contracts';
import { styles } from './styles';

type Props = {
  target: PlanTarget;
  summary: SectionSummary | null;
  compact?: boolean;
  getGaugeMetrics: (target: PlanTarget, sectionTarget?: SectionTarget) => GaugeMetric[];
  prepared?: boolean;
};

function formatSectionTarget(summary: SectionSummary | null): SectionTarget {
  return {
    targetCarbsG: summary?.targetCarbsG ?? 0,
    targetSodiumMg: summary?.targetSodiumMg ?? 0,
    targetWaterMl: summary?.targetWaterMl ?? 0,
  };
}

/**
 * Coverage of an aid station told in words first: the race-control wristband
 * (OK / À ajuster / Insuffisant, or « À préparer » before any distribution)
 * next to its title, on the card's own white surface (no tinted frame).
 */
export function AidStationCoveragePanel({ target, summary, compact = false, getGaugeMetrics, prepared = true }: Props) {
  if (!prepared) {
    // « Préparer ma nutrition » above the cards already says how to fill them:
    // a collapsed card only wears the wristband.
    if (compact) {
      return <View style={styles.coverageCompactRow}>
        <StatusPill label="À préparer" tone="info" />
      </View>;
    }
    return <View style={styles.coveragePanel}>
      <View style={styles.coveragePanelHeader}>
        <StatusPill label="À préparer" tone="info" />
        <Text style={styles.coveragePanelTitle}>Prépare ta nutrition de course</Text>
      </View>
      <Text style={styles.coveragePanelDetail}>Répartis tes produits automatiquement pour vérifier tes besoins en glucides, eau et sodium.</Text>
    </View>;
  }
  const coverage = summarizeCoverage(getGaugeMetrics(target, formatSectionTarget(summary)));
  // Coverage state worn as a race-control wristband (OK / À ajuster / Insuffisant).
  const pillTone = coverage.severity === 'ok' ? 'success' : coverage.severity === 'warning' ? 'warning' : 'danger';

  if (compact) {
    return (
      <View style={styles.coverageCompactRow}>
        <StatusPill label={coverage.shortLabel} tone={pillTone} />
        <Text style={styles.coverageCompactTitle} numberOfLines={2}>
          {coverage.title}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.coveragePanel}>
      <View style={styles.coveragePanelHeader}>
        <StatusPill label={coverage.shortLabel} tone={pillTone} />
        <Text style={styles.coveragePanelTitle}>{coverage.title}</Text>
      </View>
      <Text style={styles.coveragePanelDetail}>{coverage.detail}</Text>
      <Text style={styles.coveragePanelAction}>{coverage.action}</Text>
      <View style={styles.coverageChipRow}>
        {coverage.chips.map((chip) => (
          <View key={chip} style={styles.coverageChip}>
            <Text style={styles.coverageChipText}>{chip}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
