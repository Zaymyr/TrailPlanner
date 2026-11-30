import { useCallback, useState, type Ref } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ResolvedRacebookTheme } from '@pace-yourself/design-system';
import { StatusBar } from 'expo-status-bar';
import { Animated, Modal, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { DataText } from '../themed/DataText';
import { IconAction } from '../themed/IconAction';
import { SheetHeader } from '../themed/SheetHeader';
import { Text } from '../themed/Text';
import { Colors } from '../../constants/colors';
import { RacebookBrandLogo } from './RacebookSponsorExperience';
import {
  RACE_WORKSPACE_COMPACT_BODY_HEIGHT,
  RACE_WORKSPACE_TOOLBAR_HEIGHT,
  RaceWorkspaceCommonBlock,
  RaceWorkspaceCompactIdentity,
  RaceWorkspaceTopRow,
} from '../race-workspace/RaceWorkspaceHeaderCommon';

/**
 * Initial expanded height before the content is measured: the former 268
 * estimate minus the eyebrow line (16 + 2 gap) that now labels the back
 * control. The emergency call sits in the top row, so callers no longer add
 * a footer row for it.
 */
export const RACEBOOK_HERO_BODY_HEIGHT = 250;
/** Below this width (in text-scaled points) the emergency call is icon-only. */
const EMERGENCY_PILL_MIN_WIDTH = 400;
/** Longest phone shown in the emergency pill ("112", "15", "04 50 …" is too long). */
const EMERGENCY_PILL_MAX_PHONE_LENGTH = 8;
export const RACEBOOK_HERO_COMPACT_BODY_HEIGHT = RACE_WORKSPACE_COMPACT_BODY_HEIGHT;
/** Extra travel so the compact hero's shadow also leaves the screen when it hides. */
const HIDDEN_SHADOW_CLEARANCE = 24;

type SocialLink = {
  accessibilityLabel: string;
  action: string;
  icon: keyof typeof Ionicons.glyphMap;
  url: string;
};

type Props = {
  scrollY: Animated.Value;
  topInset: number;
  expandedBodyHeight?: number;
  eventName: string | null;
  raceName: string;
  /** Race/event photo, shown blurred and veiled so it never competes with the identity text. */
  imageUrl: string | null;
  logoUrl: string | null;
  dateLabel: string | null;
  locationLabel: string | null;
  participationLabel: string | null;
  participationIcon: keyof typeof Ionicons.glyphMap;
  startTimeLabel: string;
  startTimeValue: string | null;
  maxTimeLabel: string;
  maxTimeValue: string | null;
  distanceLabel: string;
  distanceCaption: string;
  elevationGainLabel: string;
  elevationLossLabel: string | null;
  elevationCaption: string;
  descentCaption: string;
  /** Plan metrics are shown only to runners who own a plan for this race. */
  showPlanMetrics: boolean;
  planDurationLabel: string | null;
  planDurationCaption: string;
  planPaceLabel: string | null;
  planPaceCaption: string;
  backLabel: string;
  linksLabel: string;
  closeLabel: string;
  theme: ResolvedRacebookTheme;
  socialLinks: SocialLink[];
  emergency: {
    label: string;
    name: string | null;
    phone: string;
    /** No longer drawn (the top-row pill shows `label` + `phone`); kept for callers. */
    callLabel?: string;
    accessibilityLabel: string;
  } | null;
  onBack: () => void;
  onCallEmergency?: () => void;
  onOpenSocial: (url: string, action: string) => void;
  onExpandedBodyHeightChange?: (height: number) => void;
  /** A workspace switch is attached below: it carries the rounded edge and shadow. */
  attachedBelow?: boolean;
  /** Measurable wrapper of the emergency call action, in the top row in every state (guided tour highlight). */
  emergencyTargetRef?: Ref<View>;
  /** Measurable wrapper of the organizer links action (guided tour highlight). */
  linksTargetRef?: Ref<View>;
  /**
   * Replaces the course metrics (distance, D+, D−, plan) with event-level
   * figures, e.g. the Supporter Guide's races / distances / days.
   */
  metricsOverride?: { label: string; value: string }[];
  /**
   * Quick-return progress from `useQuickReturnHeader` (0 shown → 1 hidden): the
   * compact hero slides off screen and a strip in the organizer primary keeps the
   * status bar covered. Omitted, the compact hero stays pinned.
   */
  hideProgress?: Animated.Value;
};

export function RacebookCollapsibleHero({
  scrollY,
  topInset,
  expandedBodyHeight = RACEBOOK_HERO_BODY_HEIGHT,
  eventName,
  raceName,
  imageUrl,
  logoUrl,
  dateLabel,
  locationLabel,
  participationLabel,
  participationIcon,
  startTimeLabel,
  startTimeValue,
  maxTimeLabel,
  maxTimeValue,
  distanceLabel,
  distanceCaption,
  elevationGainLabel,
  elevationLossLabel,
  elevationCaption,
  descentCaption,
  showPlanMetrics,
  planDurationLabel,
  planDurationCaption,
  planPaceLabel,
  planPaceCaption,
  backLabel,
  linksLabel,
  closeLabel,
  theme,
  socialLinks,
  emergency,
  onBack,
  onCallEmergency,
  onOpenSocial,
  onExpandedBodyHeightChange,
  attachedBelow = false,
  emergencyTargetRef,
  linksTargetRef,
  metricsOverride,
  hideProgress,
}: Props) {
  const [linksVisible, setLinksVisible] = useState(false);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const expandedHeight = topInset + expandedBodyHeight;
  const compactHeight = topInset + RACEBOOK_HERO_COMPACT_BODY_HEIGHT;
  const collapseDistance = expandedHeight - compactHeight;
  const heroHeight = scrollY.interpolate({
    inputRange: [0, collapseDistance],
    outputRange: [expandedHeight, compactHeight],
    extrapolate: 'clamp',
  });
  // The expanded block is fully faded out before the compact identity starts
  // to appear, so the two titles never overlap mid-collapse.
  const expandedOpacity = scrollY.interpolate({
    inputRange: [0, collapseDistance * 0.3, collapseDistance * 0.55],
    outputRange: [1, 0.7, 0],
    extrapolate: 'clamp',
  });
  const compactOpacity = scrollY.interpolate({
    inputRange: [collapseDistance * 0.6, collapseDistance * 0.9],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  // The expanded block moves up with the shrinking hero, so its bottom edge
  // (metrics, footer) is never clipped by the hero's lower border.
  const expandedTranslateY = scrollY.interpolate({
    inputRange: [0, collapseDistance],
    outputRange: [0, -collapseDistance],
    extrapolate: 'clamp',
  });
  const hiddenTranslateY = hideProgress?.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -(compactHeight + HIDDEN_SHADOW_CLEARANCE)],
    extrapolate: 'clamp',
  });
  const statusStripOpacity = hideProgress?.interpolate({
    inputRange: [0, 0.2],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const onPrimary = theme.onPrimaryColor;
  const hasEmergency = Boolean(emergency && onCallEmergency);
  // The labelled pill only when it fits beside the back label and the links button.
  const showEmergencyPill = Boolean(emergency)
    && windowWidth / Math.max(1, fontScale) >= EMERGENCY_PILL_MIN_WIDTH
    && (emergency?.phone.trim().length ?? Infinity) <= EMERGENCY_PILL_MAX_PHONE_LENGTH;

  const handleExpandedLayout = useCallback((event: LayoutChangeEvent) => {
    // The block sits below the toolbar inside its clip, so add the toolbar back.
    onExpandedBodyHeightChange?.(Math.ceil(event.nativeEvent.layout.height + RACE_WORKSPACE_TOOLBAR_HEIGHT));
  }, [onExpandedBodyHeightChange]);

  return (
    <>
      <Animated.View
        style={[
          styles.hero,
          attachedBelow && styles.heroAttached,
          {
            height: heroHeight,
            backgroundColor: theme.primaryColor,
          },
          hiddenTranslateY ? { transform: [{ translateY: hiddenTranslateY }] } : undefined,
        ]}
      >
        <StatusBar style={theme.onPrimaryColor === '#FFFFFF' ? 'light' : 'dark'} />
        {imageUrl ? (
          <Animated.View style={[styles.heroImage, { top: topInset, opacity: expandedOpacity }]}>
            <Animated.Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={24} accessible={false} />
          </Animated.View>
        ) : null}
        {imageUrl ? <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.primaryColor, opacity: HERO_PHOTO_VEIL_OPACITY }]} /> : null}

        {/*
          One top row in every state: quiet back (chevron + event name, which
          cross-fades to the compact identity), organizer links and the
          emergency call, all in the on-primary colour.
        */}
        <RaceWorkspaceTopRow
          backAccessibilityValue={eventName && eventName !== raceName ? eventName : null}
          backLabel={backLabel}
          backTestID="racebook-back-to-catalog"
          color={onPrimary}
          compactIdentity={<RaceWorkspaceCompactIdentity title={raceName} courseName={eventName} startLabel={startTimeLabel} startTime={startTimeValue} color={onPrimary} />}
          compactOpacity={compactOpacity}
          eyebrow={eventName && eventName !== raceName ? eventName : null}
          eyebrowOpacity={expandedOpacity}
          onBack={onBack}
          topInset={topInset}
          trailing={socialLinks.length > 0 || hasEmergency ? (
            <>
              {socialLinks.length > 0 ? (
                <View collapsable={false} ref={linksTargetRef}>
                  <IconAction
                    accessibilityLabel={linksLabel}
                    color={onPrimary}
                    icon={<Ionicons name="link-outline" size={18} color={onPrimary} />}
                    onPress={() => setLinksVisible(true)}
                    variant="quiet"
                  />
                </View>
              ) : null}
              {emergency && onCallEmergency ? (
                <View collapsable={false} ref={emergencyTargetRef}>
                  {showEmergencyPill ? (
                    <IconAction
                      accessibilityLabel={emergency.accessibilityLabel}
                      color={onPrimary}
                      icon={<Ionicons name="call" size={16} color={onPrimary} />}
                      label={(
                        <>
                          <Text numberOfLines={1} style={[styles.emergencyLabel, { color: onPrimary }]}>{emergency.label}</Text>
                          <DataText numberOfLines={1} style={[styles.emergencyPhone, { color: onPrimary }]}>{emergency.phone}</DataText>
                        </>
                      )}
                      onPress={onCallEmergency}
                      variant="quiet"
                    />
                  ) : (
                    // Icon only: the danger fill carries the meaning the label no longer gives.
                    <IconAction
                      accessibilityLabel={emergency.accessibilityLabel}
                      color={onPrimary}
                      icon={<Ionicons name="call" size={17} color={Colors.textOnBrand} />}
                      onPress={onCallEmergency}
                      tone="danger"
                      variant="quiet"
                    />
                  )}
                </View>
              ) : null}
            </>
          ) : null}
        />

        {/* Clipped below the toolbar so the rising block never slides under the top row. */}
        <View pointerEvents="box-none" style={[styles.expandedClip, { top: topInset + RACE_WORKSPACE_TOOLBAR_HEIGHT }]}>
        <Animated.View
          onLayout={handleExpandedLayout}
          style={[styles.expandedContent, { opacity: expandedOpacity, transform: [{ translateY: expandedTranslateY }] }]}
        >
          <RaceWorkspaceCommonBlock
            title={raceName}
            dateLabel={dateLabel}
            locationLabel={locationLabel}
            startLabel={startTimeLabel}
            startTime={startTimeValue}
            maxTimeLabel={maxTimeLabel}
            maxTime={maxTimeValue}
            color={theme.onPrimaryColor}
            metrics={metricsOverride ?? [
              { label: distanceCaption, value: distanceLabel },
              { label: elevationCaption, value: elevationGainLabel },
              { label: descentCaption, value: elevationLossLabel ?? '—' },
              ...(showPlanMetrics ? [
                { label: planDurationCaption, value: planDurationLabel ?? '—' },
                { label: planPaceCaption, value: planPaceLabel ?? '—' },
              ] : []),
            ]}
            titleAccessory={logoUrl ? (
              <View style={styles.logoSurface}>
                <RacebookBrandLogo uri={logoUrl} style={styles.logo} accessibilityLabel={eventName ?? raceName} />
              </View>
            ) : null}
            startAccessory={participationLabel ? (
              <View style={styles.participation}>
                <Ionicons name={participationIcon} size={15} color={onPrimary} />
                <Text numberOfLines={1} style={[styles.participationText, { color: onPrimary }]}>{participationLabel}</Text>
              </View>
            ) : null}
          />
        </Animated.View>
        </View>
        <Modal
          animationType="fade"
          onRequestClose={() => setLinksVisible(false)}
          transparent
          visible={linksVisible}
        >
          <Pressable accessibilityRole="button" onPress={() => setLinksVisible(false)} style={styles.linksBackdrop}>
            <Pressable accessibilityRole="none" onPress={(event) => event.stopPropagation()} style={styles.linksSheet}>
              <SheetHeader
                closeLabel={closeLabel}
                onClose={() => setLinksVisible(false)}
                showHandle={false}
                title={linksLabel}
              />
              {socialLinks.map((link) => (
                <Pressable
                  key={link.action}
                  accessibilityRole="link"
                  onPress={() => {
                    setLinksVisible(false);
                    onOpenSocial(link.url, link.action);
                  }}
                  style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
                >
                  <Ionicons name={link.icon} size={20} color={Colors.brandPrimary} />
                  <Text style={styles.linkLabel}>{link.accessibilityLabel}</Text>
                  <Ionicons name="open-outline" size={18} color={Colors.textSecondary} />
                </Pressable>
              ))}
            </Pressable>
          </Pressable>
        </Modal>
      </Animated.View>
      {statusStripOpacity && topInset > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.statusStrip, { height: topInset, backgroundColor: theme.primaryColor, opacity: statusStripOpacity }]}
        />
      ) : null}
    </>
  );
}

const HERO_PHOTO_VEIL_OPACITY = 0.9;

const styles = StyleSheet.create({
  heroImage: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  hero: { position: 'absolute', zIndex: 20, top: 0, left: 0, right: 0, overflow: 'hidden', borderBottomLeftRadius: 24, borderBottomRightRadius: 24, shadowColor: '#1A1A1A', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 7 }, elevation: 8 },
  // Above the hero (20) and the attached Livret/plan switch (29).
  statusStrip: { position: 'absolute', zIndex: 31, top: 0, left: 0, right: 0 },
  heroAttached: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, shadowOpacity: 0, elevation: 0 },
  pressed: { opacity: 0.64 },
  expandedClip: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  expandedContent: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 16 },
  logoSurface: { width: 44, height: 36, flexShrink: 0, padding: 4, borderRadius: 10, backgroundColor: Colors.surface },
  logo: { width: '100%', height: '100%' },
  participation: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  participationText: { flexShrink: 1, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  emergencyLabel: { fontSize: 13, lineHeight: 17, fontWeight: '700' },
  emergencyPhone: { flexShrink: 0, fontSize: 13, lineHeight: 17, fontWeight: '800' },
  linksBackdrop: { flex: 1, justifyContent: 'flex-end', padding: 16, backgroundColor: 'rgba(26,26,26,0.42)' },
  linksSheet: { gap: 8, padding: 16, borderRadius: 20, backgroundColor: Colors.surface },
  linkRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 12, backgroundColor: Colors.surfaceSecondary },
  linkLabel: { flex: 1, color: Colors.textPrimary, fontSize: 14, lineHeight: 19, fontWeight: '700' },
});
