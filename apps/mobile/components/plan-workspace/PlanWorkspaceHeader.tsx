import { useCallback, useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { Animated, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { Colors } from '../../constants/colors';
import { emitHelpTutorialRequest } from '../../lib/helpTutorial';
import type { RunnerPlanUnlockBadge } from '../../lib/runnerPlanAccess';
import { useI18n } from '../../lib/i18n';
import {
  RACE_WORKSPACE_COMPACT_BODY_HEIGHT,
  RACE_WORKSPACE_TOOLBAR_HEIGHT,
  RaceWorkspaceCommonBlock,
  RaceWorkspaceCompactIdentity,
  RaceWorkspaceTopRow,
  type RaceWorkspaceMetric,
} from '../race-workspace/RaceWorkspaceHeaderCommon';
import { IconAction } from '../themed/IconAction';
import { StatusPill } from '../themed/StatusPill';
import { Text } from '../themed/Text';

/**
 * Initial expanded height before the content is measured. The event name now
 * labels the back control, so the former eyebrow line (18) is gone.
 */
export const PLAN_WORKSPACE_HEADER_BODY_HEIGHT = 218;
export const PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT = RACE_WORKSPACE_COMPACT_BODY_HEIGHT;
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type Props = {
  scrollY: Animated.Value;
  topInset: number;
  expandedBodyHeight?: number;
  title: string;
  subtitle?: string | null;
  dateLabel?: string | null;
  locationLabel?: string | null;
  startTime?: string | null;
  maxTime?: string | null;
  metrics: RaceWorkspaceMetric[];
  saveStatus: SaveStatus;
  onBack: () => void;
  onExpandedBodyHeightChange?: (height: number) => void;
  /** A workspace switch is attached below: it carries the rounded edge and shadow. */
  attachedBelow?: boolean;
  /** Shown once the plan is unlocked (purchase, subscription or launch offer). */
  unlockBadge?: RunnerPlanUnlockBadge | null;
};

export function PlanWorkspaceHeader({
  scrollY,
  topInset,
  expandedBodyHeight = PLAN_WORKSPACE_HEADER_BODY_HEIGHT,
  title,
  subtitle,
  dateLabel,
  locationLabel,
  metrics,
  saveStatus,
  onBack,
  onExpandedBodyHeightChange,
  attachedBelow = false,
  unlockBadge = null,
  startTime,
  maxTime,
}: Props) {
  const { t } = useI18n();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [compact, setCompact] = useState(false);
  const expandedHeight = topInset + expandedBodyHeight;
  const compactHeight = topInset + PLAN_WORKSPACE_HEADER_COMPACT_BODY_HEIGHT;
  const collapseDistance = expandedHeight - compactHeight;
  const height = scrollY.interpolate({ inputRange: [0, collapseDistance], outputRange: [expandedHeight, compactHeight], extrapolate: 'clamp' });
  const expandedOpacity = scrollY.interpolate({ inputRange: [0, collapseDistance * 0.6, collapseDistance * 0.9], outputRange: [1, 0.75, 0], extrapolate: 'clamp' });
  // The eyebrow and the compact identity share the back label slot: the first
  // is gone before the second appears (same staging as the RaceBook hero).
  const eyebrowOpacity = scrollY.interpolate({ inputRange: [0, collapseDistance * 0.3, collapseDistance * 0.55], outputRange: [1, 0.7, 0], extrapolate: 'clamp' });
  const compactOpacity = scrollY.interpolate({ inputRange: [collapseDistance * 0.6, collapseDistance * 0.9], outputRange: [0, 1], extrapolate: 'clamp' });
  useEffect(() => { const listener = scrollY.addListener(({ value }) => setCompact(value >= collapseDistance * 0.72)); return () => scrollY.removeListener(listener); }, [collapseDistance, scrollY]);
  const unlockBadgeLabel = unlockBadge ? t.planWorkspace.unlockBadges[unlockBadge] : null;
  const unlockBadgeIcon = unlockBadge === 'premium' ? 'star' : unlockBadge === 'planOffered' ? 'gift' : 'lock-open';
  const statusLabel = saveStatus === 'saving' ? t.common.saving : saveStatus === 'saved' ? t.planWorkspace.saved : saveStatus === 'error' ? t.planWorkspace.saveError : null;
  const eyebrow = subtitle && subtitle !== title ? subtitle : null;
  // A 360pt phone cannot hold the event name, the status text and help: keep the icon.
  const showStatusText = !eyebrow || windowWidth / Math.max(1, fontScale) >= SAVE_STATUS_TEXT_MIN_WIDTH;
  const handleExpandedLayout = useCallback((event: LayoutChangeEvent) => {
    onExpandedBodyHeightChange?.(Math.ceil(event.nativeEvent.layout.height - topInset));
  }, [onExpandedBodyHeightChange, topInset]);

  return <Animated.View style={[styles.header, attachedBelow && styles.headerAttached, { height }]}>
    <StatusBar style="light" />
    <RaceWorkspaceTopRow
      // Collapsed, the expanded block is hidden from screen readers: the back control carries the title.
      backAccessibilityValue={compact ? title : eyebrow}
      backLabel={t.planWorkspace.backToPlans}
      color={Colors.textOnBrand}
      compactIdentity={<RaceWorkspaceCompactIdentity title={title} courseName={subtitle} startLabel={t.planWorkspace.start} startTime={startTime} color={Colors.textOnBrand} />}
      compactOpacity={compactOpacity}
      eyebrow={eyebrow}
      eyebrowOpacity={eyebrowOpacity}
      onBack={onBack}
      topInset={topInset}
      trailing={<>
        {statusLabel ? <View
          accessibilityLabel={statusLabel}
          accessibilityLiveRegion="polite"
          accessible
          pointerEvents="none"
          style={styles.statusItem}
        >
          <Ionicons name={saveStatus === 'error' ? 'alert-circle' : saveStatus === 'saving' ? 'sync' : 'checkmark-circle'} size={showStatusText ? 13 : 16} color={saveStatus === 'error' ? '#FFD4D4' : Colors.textOnBrand} />
          {showStatusText ? <Text numberOfLines={1} style={styles.statusText}>{statusLabel}</Text> : null}
        </View> : null}
        <IconAction accessibilityLabel={t.planWorkspace.openHelp} color={Colors.textOnBrand} icon={<Ionicons name="help" size={22} color={Colors.textOnBrand} />} onPress={() => emitHelpTutorialRequest('planEdit')} variant="quiet" />
      </>}
    />
    <Animated.View
      accessibilityElementsHidden={compact}
      importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'}
      onLayout={handleExpandedLayout}
      pointerEvents={compact ? 'none' : 'auto'}
      style={[styles.expanded, { paddingTop: topInset + RACE_WORKSPACE_TOOLBAR_HEIGHT, opacity: expandedOpacity }]}
    >
      <RaceWorkspaceCommonBlock
        title={title}
        dateLabel={dateLabel}
        locationLabel={locationLabel}
        startLabel={t.planWorkspace.start}
        startTime={startTime}
        maxTimeLabel={t.planWorkspace.maximumTime}
        maxTime={maxTime}
        metrics={metrics}
        color={Colors.textOnBrand}
        titleAccessory={unlockBadgeLabel ? <View pointerEvents="none" style={styles.unlockBadge} testID="plan-unlock-badge">
          <StatusPill icon={<Ionicons name={unlockBadgeIcon} size={12} color={Colors.textSecondary} />} label={unlockBadgeLabel} />
        </View> : null}
        titleAccessoryWraps
      />
    </Animated.View>
  </Animated.View>;
}

/** Below this width (in text-scaled points) the save status keeps only its icon when an event name is shown. */
const SAVE_STATUS_TEXT_MIN_WIDTH = 400;

const styles = StyleSheet.create({
  header: { position: 'absolute', zIndex: 30, top: 0, left: 0, right: 0, overflow: 'hidden', backgroundColor: Colors.brandPrimary, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, shadowColor: '#1A1A1A', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 7 }, elevation: 8 },
  headerAttached: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, shadowOpacity: 0, elevation: 0 },
  expanded: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 16 },
  statusItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unlockBadge: { flexShrink: 0 },
  statusText: { color: Colors.textOnBrand, fontSize: 11, lineHeight: 14, fontWeight: '700', opacity: 0.84 },
});
