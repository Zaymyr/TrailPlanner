import type { ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Animated, StyleSheet, View } from 'react-native';

import { DataText } from '../themed/DataText';
import { IconAction } from '../themed/IconAction';
import { Text } from '../themed/Text';
import { formatCoteUnit, splitCoteLabel } from '../../lib/trailSignature';

export type RaceWorkspaceMetric = { label: string; value: string };

/**
 * Height of the toolbar row that holds the back control and the trailing
 * actions. The expanded content always starts below it, so no text can sit
 * under a button. Controls are 44 dp tall and placed 8 dp below the safe area
 * in both the expanded and the compact header.
 */
export const RACE_WORKSPACE_TOOLBAR_HEIGHT = 56;
export const RACE_WORKSPACE_ACTION_TOP_OFFSET = 8;
export const RACE_WORKSPACE_COMPACT_BODY_HEIGHT = 60;
/** Pressables keep the 48 dp watch box, centred in the 60 dp compact body (44 dp visuals at 8 dp). */
const TOP_ROW_BOX = 48;
const TOP_ROW_TOP = (RACE_WORKSPACE_COMPACT_BODY_HEIGHT - TOP_ROW_BOX) / 2;

type AnimatedOpacity = Animated.AnimatedInterpolation<number> | Animated.Value | number;

/**
 * Persistent top row of the RaceBook hero and the plan workspace header, in
 * the same place expanded and collapsed: a quiet back control (chevron, then
 * the event name in the eyebrow style, cross-fading to the compact identity
 * once collapsed) and the trailing actions. The two labels never overlap:
 * callers pass opacities whose ranges do not intersect.
 */
export function RaceWorkspaceTopRow({
  topInset,
  color,
  backLabel,
  onBack,
  backTestID,
  backAccessibilityValue,
  eyebrow,
  compactIdentity,
  eyebrowOpacity,
  compactOpacity,
  trailing,
}: {
  topInset: number;
  color: string;
  /** Accessibility label of the back control (the eyebrow is only its visible label). */
  backLabel: string;
  onBack: () => void;
  backTestID?: string;
  /**
   * Announced after `backLabel`: the visible label lives inside the pressable,
   * so screen readers would not reach it otherwise (event name, or the
   * compact title once collapsed).
   */
  backAccessibilityValue?: string | null;
  eyebrow?: string | null;
  compactIdentity: ReactNode;
  eyebrowOpacity: AnimatedOpacity;
  compactOpacity: AnimatedOpacity;
  trailing?: ReactNode;
}) {
  return <View pointerEvents="box-none" style={[styles.topRow, { top: topInset + TOP_ROW_TOP }]}>
    {/* The pressable hugs the chevron and the event name: blank header space must not go back. */}
    <View pointerEvents="box-none" style={styles.backArea}>
      <IconAction
        accessibilityLabel={backLabel}
        accessibilityValue={backAccessibilityValue ? { text: backAccessibilityValue } : undefined}
        color={color}
        label={eyebrow ? <Animated.View style={[styles.backLabelSlot, { opacity: eyebrowOpacity }]}>
          <Text numberOfLines={1} style={[styles.kicker, { color }]}>{eyebrow}</Text>
        </Animated.View> : undefined}
        onPress={onBack}
        style={styles.back}
        testID={backTestID}
        variant="quietBack"
      />
      <Animated.View pointerEvents="none" style={[styles.backCompact, { opacity: compactOpacity }]}>
        {compactIdentity}
      </Animated.View>
    </View>
    {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
  </View>;
}

export function RaceWorkspaceCompactIdentity({
  title,
  courseName,
  startLabel,
  startTime,
  color,
}: {
  title: string;
  courseName?: string | null;
  startLabel: string;
  startTime?: string | null;
  color: string;
}) {
  const detail = [courseName && courseName !== title ? courseName : null, startTime ? `${startLabel} ${startTime}` : null]
    .filter(Boolean)
    .join(' · ');
  return <View style={styles.compactCopy}>
    <Text numberOfLines={1} style={[styles.compactTitle, { color }]}>{title}</Text>
    {detail ? <Text numberOfLines={1} style={[styles.compactDetail, { color }]}>{detail}</Text> : null}
  </View>;
}

/**
 * Shared expanded content of the RaceBook and plan workspace headers. Both
 * screens render the same elements in the same order and at the same
 * positions. The event name is not repeated here: it labels the back control
 * of `RaceWorkspaceTopRow`. Screen-specific content goes in two slots:
 * `titleAccessory` at the right end of the title row (RaceBook organizer
 * logo; with `titleAccessoryWraps`, e.g. the plan wristband, it wraps under
 * the title when there is no room) and `startAccessory` on the departure line
 * (RaceBook participation), which wraps to its own line on narrow screens.
 */
export function RaceWorkspaceCommonBlock({
  title,
  dateLabel,
  locationLabel,
  startLabel,
  startTime,
  maxTimeLabel,
  maxTime,
  metrics,
  color,
  titleAccessory,
  titleAccessoryWraps = false,
  startAccessory,
}: {
  title: string;
  dateLabel?: string | null;
  locationLabel?: string | null;
  startLabel: string;
  startTime?: string | null;
  maxTimeLabel: string;
  maxTime?: string | null;
  metrics: RaceWorkspaceMetric[];
  color: string;
  titleAccessory?: ReactNode;
  titleAccessoryWraps?: boolean;
  startAccessory?: ReactNode;
}) {
  const informationLine = [dateLabel, locationLabel].filter(Boolean).join(' · ');
  const startLine = startTime ? `${startLabel} ${startTime}${maxTime ? ` · ${maxTimeLabel} ${maxTime}` : ''}` : null;
  const titleRowStyle = titleAccessory ? (titleAccessoryWraps ? styles.titleRowWrap : styles.titleRow) : undefined;
  const titleFlexStyle = titleAccessory ? (titleAccessoryWraps ? styles.titleShrink : styles.titleFill) : undefined;

  return <View style={styles.block}>
    <View style={titleRowStyle}>
      <Text
        accessibilityRole="header"
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        numberOfLines={2}
        style={[styles.title, titleFlexStyle, { color }]}
      >
        {title}
      </Text>
      {titleAccessory ?? null}
    </View>
    {informationLine || startLine || startAccessory ? <View style={styles.information}>
      {informationLine ? <View style={styles.infoItem}>
        <Ionicons color={color} name="calendar-outline" size={15} />
        <Text numberOfLines={1} style={[styles.infoText, { color }]}>{informationLine}</Text>
      </View> : null}
      {startLine || startAccessory ? <View style={styles.startRow}>
        {startLine ? <View style={[styles.infoItem, styles.startItem]}>
          <Ionicons color={color} name="time-outline" size={15} />
          <Text numberOfLines={1} style={[styles.infoText, styles.startText, { color }]}>{startLine}</Text>
        </View> : null}
        {startAccessory ?? null}
      </View> : null}
    </View> : null}
    <View style={styles.metrics}>
      {metrics.map((metric, index) => <View
        key={metric.label}
        style={[styles.metric, index > 0 && styles.metricDivider]}
      >
        <MetricCote color={color} value={metric.value} />
        <Text adjustsFontSizeToFit minimumFontScale={0.75} numberOfLines={1} style={[styles.metricLabel, { color }]}>{metric.label}</Text>
      </View>)}
    </View>
  </View>;
}

/** Map-style cote: bold figure with its unit in compact spaced capitals. */
function MetricCote({ value, color }: { value: string; color: string }) {
  const parts = splitCoteLabel(value);
  return (
    <DataText adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1} style={[styles.metricValue, { color }]}>
      {parts.value}
      {parts.unit ? <DataText style={[styles.metricUnit, { color }]}>{` ${formatCoteUnit(parts.unit)}`}</DataText> : null}
    </DataText>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  topRow: { position: 'absolute', zIndex: 5, left: 8, right: 14, height: TOP_ROW_BOX, flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Free width of the row: holds the back control and, over it, the compact identity once collapsed.
  backArea: { flex: 1, minWidth: 0, height: TOP_ROW_BOX, justifyContent: 'center' },
  back: { alignSelf: 'flex-start', maxWidth: '100%' },
  backLabelSlot: { minHeight: 44, justifyContent: 'center' },
  // Starts after the chevron (6pt padding + 20pt glyph + 4pt gap) and is never a touch target.
  backCompact: { position: 'absolute', top: 0, bottom: 0, left: 30, right: 0, flexDirection: 'row', alignItems: 'center' },
  trailing: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  compactCopy: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  compactTitle: { fontSize: 17, lineHeight: 21, fontWeight: '800' },
  compactDetail: { fontSize: 11, lineHeight: 14, fontWeight: '700', opacity: 0.82 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleRowWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 6 },
  titleFill: { flex: 1, minWidth: 0 },
  titleShrink: { flexShrink: 1, minWidth: 0 },
  kicker: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase', opacity: 0.8 },
  title: { fontSize: 28, lineHeight: 32, fontWeight: '800', textAlign: 'left' },
  information: { gap: 4 },
  infoItem: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  startRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  startItem: { flexShrink: 1 },
  infoText: { flexShrink: 1, fontSize: 14, lineHeight: 19, fontWeight: '600', opacity: 0.9 },
  startText: { fontWeight: '700', opacity: 1 },
  metrics: { minHeight: 56, flexDirection: 'row', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(0,0,0,0.18)', overflow: 'hidden' },
  metric: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: 4, paddingVertical: 8 },
  metricDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.3)' },
  metricValue: { fontSize: 15, lineHeight: 19, fontWeight: '800', textAlign: 'center' },
  metricUnit: { fontSize: 10, fontWeight: '600', letterSpacing: 0.9, opacity: 0.86 },
  metricLabel: { fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'center', opacity: 0.78 },
});
