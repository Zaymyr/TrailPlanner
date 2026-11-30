import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import {
  buildLocalDepartureAt,
  buildRaceDateBase,
  normalizePlanClock,
  readOrganizerStartTime,
} from '../../lib/planDeparture';
import {
  applyStoredDepartureTime,
  formatCheckpointTime,
  formatClock,
  getPlanSummaryDepartureTimeStorageKey,
  type PlanSummary,
  type PlanSummaryCheckpoint,
  type PlanSummaryProduct,
} from '../../lib/planSummary';
import { formatDepartureDelta, normalizePlanStartWaves, type PlanStartWave } from '../../lib/planRecapDeparture';
import { formatProductDisplayName } from '../../lib/productDisplayName';
import { createPlanShareLinkSynchronizer } from '../../lib/planShareLinks';
import {
  getOwnedPlanShare,
  getPlanShareFollowers,
  removePlanShareFollower,
  revokePlanShare,
} from '../../lib/followedPlans';
import { captureAnalyticsEvent } from '../../lib/posthog';
import { readOfflineCache, writeOfflineCache } from '../../lib/offlineCache';
import { isPostgrestNetworkFailure } from '../../lib/offlineCacheFormat';
import { supabase } from '../../lib/supabase';
import { DataText } from '../themed/DataText';
import { MetricTile } from '../themed/MetricTile';
import { Text } from '../themed/Text';
import { ActionButton } from '../themed/ActionButton';
import { Button } from '../themed/Button';
import { PlanWorkspaceStickyBar } from './PlanWorkspaceStickyBar';
import { CourseWeatherPassageRow, CourseWeatherPlanNote } from '../course-weather/CourseWeatherPassage';
import { useCourseWeather } from '../course-weather/useCourseWeather';
import { buildCourseWeatherPassageLines, selectCourseWeatherDisplay, type CourseWeatherPassageLine } from '../../lib/courseWeather';

type Props = {
  id: string;
  summary: PlanSummary;
  contentTopInset: number;
  /** Notice rendered at the top of the scroll content (scrolls away with it). */
  topNotice?: ReactNode;
  stickyTopInset: number;
  stickyRevealOffset: number;
  shareOnMount?: boolean;
  onShareIntentConsumed?: () => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
};

/** Official start of the plan's race, kept on the device for offline summaries. */
type PlanRaceStartCopy = { raceDate: string | null; startTime: string | null; waves: PlanStartWave[]; raceId?: string | null };

function formatLiters(value: number) {
  return Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1);
}

function getWaterInstruction(checkpoint: PlanSummaryCheckpoint, summary: PlanSummary, copy: ReturnType<typeof useI18n>['t']['planSummary']) {
  if (checkpoint.waterState === 'full') return copy.waterFull.replace('{liters}', formatLiters(summary.waterBagLiters));
  if (checkpoint.waterState === 'refill') return copy.waterRefill;
  if (checkpoint.waterState === 'finish') return copy.waterFinish;
  return copy.waterUnavailable;
}

function ProductLine({ product }: { product: PlanSummaryProduct }) {
  return (
    <View style={styles.productLine}>
      <View style={styles.productMain}>
        <Text numberOfLines={2} weight="semibold">{formatProductDisplayName(product.name)}</Text>
        {product.brand ? <Text tone="secondary" size="xs">{product.brand}</Text> : null}
      </View>
      <View style={styles.productMeta}>
        <DataText tone="brand" weight="bold">x{product.quantity}</DataText>
        <DataText tone="secondary" size="xs">{Math.round(product.carbsG)}g / {Math.round(product.sodiumMg)}mg</DataText>
      </View>
    </View>
  );
}

function CheckpointCard({ checkpoint, departureTime, summary, weather }: { checkpoint: PlanSummaryCheckpoint; departureTime: Date; summary: PlanSummary; weather?: CourseWeatherPassageLine }) {
  const { locale, t } = useI18n();
  const noAssistance = checkpoint.assistanceState === 'unavailable';
  const assistance = checkpoint.assistanceState === 'available' && !checkpoint.isStart && !checkpoint.isFinish;
  return (
    <View style={[styles.checkpointCard, assistance && styles.assistanceCard, noAssistance && styles.mutedCard]}>
      <View style={styles.checkpointHeader}>
        <View style={styles.productMain}>
          <Text weight="bold" style={styles.checkpointTitle}>{checkpoint.name}</Text>
          <DataText tone="secondary" size="xs">{checkpoint.distanceKm.toLocaleString(undefined, { maximumFractionDigits: 1 })} km · {formatCheckpointTime(checkpoint, departureTime)}</DataText>
        </View>
        <Ionicons name={checkpoint.isFinish || checkpoint.isStart ? 'flag-outline' : 'trail-sign'} size={20} color={Colors.brandPrimary} />
      </View>
      <CourseWeatherPassageRow line={weather} />
      <View style={styles.chips}>
        <Text style={styles.chip}>{getWaterInstruction(checkpoint, summary, t.planSummary)}</Text>
        {checkpoint.solidState === 'unavailable' ? <Text style={styles.chip}>{t.planSummary.solidUnavailable}</Text> : null}
        {checkpoint.assistanceState === 'available' || checkpoint.assistanceState === 'start' ? (
          <Text style={styles.chip}>{t.planSummary.assistanceAvailable}</Text>
        ) : null}
        {checkpoint.pauseMinutes > 0 ? <Text style={styles.chip}>{t.planSummary.pause} +{Math.round(checkpoint.pauseMinutes)} min</Text> : null}
        {noAssistance ? <Text style={styles.chip}>{t.planSummary.noAssistance}</Text> : null}
      </View>
      {!noAssistance ? (
        checkpoint.supplies.length > 0
          ? <View style={styles.compactProducts}>{checkpoint.supplies.map((product) => <View key={product.productId} style={styles.productPill}><Text numberOfLines={2} style={styles.productPillText}>{formatProductDisplayName(product.name)}</Text><DataText tone="brand" weight="bold" size="xs">x{product.quantity}</DataText></View>)}</View>
          : <Text tone="secondary">{checkpoint.isFinish ? (locale === 'fr' ? 'Rien à prévoir' : 'Nothing planned') : t.planSummary.nothingToGive}</Text>
      ) : null}
    </View>
  );
}

export function PlanRecapContent({ id, summary, contentTopInset, topNotice = null, stickyTopInset, stickyRevealOffset, shareOnMount = false, onShareIntentConsumed, onScroll }: Props) {
  const { locale, t } = useI18n();
  const insets = useSafeAreaInsets();
  const [departureTime, setDepartureTime] = useState(() => new Date());
  const [officialDepartureTime, setOfficialDepartureTime] = useState<Date | null>(null);
  const [startWaves, setStartWaves] = useState<PlanStartWave[]>([]);
  const [departureReady, setDepartureReady] = useState(false);
  const [raceId, setRaceId] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerHour, setPickerHour] = useState('00');
  const [pickerMinute, setPickerMinute] = useState('00');
  const [sharing, setSharing] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  // The top notice pushes the intro actions down: the sticky copy appears only
  // once they have actually scrolled under the header.
  const topNoticeHeightRef = useRef(0);
  const [shareFollowers, setShareFollowers] = useState<{ id: string; displayName: string | null; nickname: string | null }[]>([]);
  const [ownedShareId, setOwnedShareId] = useState<string | null>(null);
  const [shareRevoked, setShareRevoked] = useState(false);
  const automaticShareRef = useRef(false);
  const synchronizerRef = useRef(createPlanShareLinkSynchronizer());
  const targetSummary = useMemo(() => `${Math.round(summary.targetCarbsPerHour)} g/h · ${Math.round(summary.targetWaterPerHour)} ml/h · ${Math.round(summary.targetSodiumPerHour)} mg/h`, [summary]);
  const waterRhythm = Math.max(10, Math.round((summary.targetWaterPerHour / 6) / 10) * 10);

  useEffect(() => {
    let cancelled = false;
    const fallback = new Date();
    setDepartureReady(false);
    Promise.all([
      AsyncStorage.getItem(getPlanSummaryDepartureTimeStorageKey(id)),
      supabase.from('race_plans').select('race_id,races(race_date,organizer_details)').eq('id', id).single(),
    ]).then(async ([stored, result]) => {
      if (cancelled) return;
      let raceDate: string | null | undefined;
      let startTime: string | null;
      let waves: PlanStartWave[] = [];
      let linkedRaceId: string | null = null;
      const offlineStart = isPostgrestNetworkFailure(result)
        ? await readOfflineCache<PlanRaceStartCopy>('plan-race-start', id)
        : null;
      if (offlineStart) {
        // No network: the official start saved with the plan's last online load.
        ({ raceDate, startTime, waves } = offlineStart.data);
        linkedRaceId = offlineStart.data.raceId ?? null;
      } else {
        const row = result.data as { race_id?: string | null; races?: { race_date?: string | null; organizer_details?: unknown } | null } | null;
        raceDate = row?.races?.race_date;
        startTime = readOrganizerStartTime(row?.races?.organizer_details);
        linkedRaceId = row?.race_id ?? null;
        if (row?.race_id) {
          const { data } = await supabase.from('race_start_waves').select('id,name,start_time').eq('race_id', row.race_id).order('order_index', { ascending: true });
          waves = normalizePlanStartWaves(data);
          if (!startTime) startTime = waves[0]?.startTime ?? null;
        }
        if (!result.error) void writeOfflineCache<PlanRaceStartCopy>('plan-race-start', id, { raceDate: raceDate ?? null, startTime, waves, raceId: linkedRaceId });
      }
      if (cancelled) return;
      const officialIso = buildLocalDepartureAt(raceDate, startTime);
      const official = officialIso ? new Date(officialIso) : null;
      const manual = applyStoredDepartureTime(stored, buildRaceDateBase(raceDate, fallback));
      setStartWaves(waves);
      setRaceId(linkedRaceId);
      setOfficialDepartureTime(official);
      setDepartureTime(manual ?? official ?? fallback);
    }).catch(() => !cancelled && setDepartureTime(fallback)).finally(() => !cancelled && setDepartureReady(true));
    return () => { cancelled = true; };
  }, [id]);

  const synchronize = useCallback(() => {
    if (!departureReady) return Promise.resolve<string | null>(null);
    return synchronizerRef.current({ summary, departureTime, locale });
  }, [departureReady, departureTime, locale, summary]);

  const refreshShareFollowers = useCallback(async () => {
    try {
      const share = await getOwnedPlanShare(id);
      setOwnedShareId(share?.id ?? null);
      setShareRevoked(Boolean(share?.revoked));
      if (!share || share.revoked) {
        setShareFollowers([]);
        return;
      }
      const result = await getPlanShareFollowers(share.id);
      setShareFollowers(result.followers);
      setShareRevoked(result.revoked);
    } catch {
      setShareFollowers([]);
    }
  }, [id]);

  useEffect(() => {
    if (departureReady) void synchronize().then(() => refreshShareFollowers()).catch(() => undefined);
  }, [departureReady, refreshShareFollowers, synchronize]);

  const handleRemoveFollower = useCallback(async (followId: string) => {
    if (!ownedShareId) return;
    await removePlanShareFollower(ownedShareId, followId);
    setShareFollowers((current) => current.filter((follower) => follower.id !== followId));
    captureAnalyticsEvent('plan crew follower removed', { source: 'plan_recap' });
  }, [ownedShareId]);

  const handleRevokeShare = useCallback(() => {
    if (!ownedShareId) return;
    Alert.alert(t.planFollow.revokeTitle, t.planFollow.revokeBody, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.planFollow.revokeLink, style: 'destructive', onPress: () => void (async () => {
        await revokePlanShare(ownedShareId);
        setShareRevoked(true);
        setShareFollowers([]);
      })() },
    ]);
  }, [ownedShareId, t.common.cancel, t.planFollow.revokeBody, t.planFollow.revokeLink, t.planFollow.revokeTitle]);

  const handleShare = useCallback(async () => {
    if (sharing || !departureReady) return;
    setSharing(true);
    try {
      const url = await synchronize();
      if (!url) throw new Error('Share link unavailable');
      await Share.share({ message: `${t.planSummary.shareLinkIntro.replace('{name}', summary.name)}\n${url}`, url });
      captureAnalyticsEvent('plan recap link shared', { aid_station_count: summary.checkpoints.length, product_count: summary.totalProductUnits });
    } catch {
      Alert.alert(t.common.error, t.planSummary.shareFailed);
    } finally {
      setSharing(false);
    }
  }, [departureReady, sharing, summary, synchronize, t.common.error, t.planSummary.shareFailed, t.planSummary.shareLinkIntro]);

  useEffect(() => {
    if (!shareOnMount || !departureReady || automaticShareRef.current) return;
    automaticShareRef.current = true;
    onShareIntentConsumed?.();
    void handleShare();
  }, [departureReady, handleShare, onShareIntentConsumed, shareOnMount]);

  const openPicker = () => {
    setPickerHour(String(departureTime.getHours()).padStart(2, '0'));
    setPickerMinute(String(departureTime.getMinutes()).padStart(2, '0'));
    setPickerVisible(true);
  };

  const confirmPicker = () => {
    const hour = Math.min(23, Math.max(0, Number.parseInt(pickerHour, 10) || 0));
    const minute = Math.min(59, Math.max(0, Number.parseInt(pickerMinute, 10) || 0));
    const next = new Date(departureTime);
    next.setHours(hour, minute, 0, 0);
    setDepartureTime(next);
    void AsyncStorage.setItem(getPlanSummaryDepartureTimeStorageKey(id), formatClock(next)).catch(() => undefined);
    setPickerVisible(false);
  };

  const selectDepartureClock = (clock: string) => {
    const normalized = normalizePlanClock(clock);
    if (!normalized) return;
    const next = applyStoredDepartureTime(normalized, departureTime);
    if (!next) return;
    setDepartureTime(next);
    void AsyncStorage.setItem(getPlanSummaryDepartureTimeStorageKey(id), normalized).catch(() => undefined);
    setPickerVisible(false);
  };

  const resetOfficialDeparture = () => {
    if (!officialDepartureTime) return;
    setDepartureTime(officialDepartureTime);
    void AsyncStorage.removeItem(getPlanSummaryDepartureTimeStorageKey(id)).catch(() => undefined);
    setPickerVisible(false);
  };

  // Weather at each planned passage (display-only), from the runner's own departure instant.
  const courseWeather = useCourseWeather(raceId);
  const weatherDisplay = selectCourseWeatherDisplay(courseWeather.entry);
  const weatherForecast = weatherDisplay.kind === 'forecast' ? weatherDisplay.forecast : null;
  const weatherLines = useMemo(
    () => weatherForecast && departureReady
      ? buildCourseWeatherPassageLines(weatherForecast, summary.checkpoints, departureTime)
      : new Map<number, CourseWeatherPassageLine>(),
    [departureReady, departureTime, summary.checkpoints, weatherForecast],
  );
  const hasPassageWeather = [...weatherLines.values()].some((line) => line.hour !== null);

  const departureDelta = officialDepartureTime
    ? formatDepartureDelta(departureTime, officialDepartureTime, locale)
    : null;

  const targetActions = (compact = false) => (
    <View style={[styles.recapIntro, compact && styles.recapIntroCompact]}>
      <View style={styles.productMain}>
        <Text tone="secondary" size={compact ? 'xs' : undefined}>{t.planSummary.hourlyTargets}</Text>
        <DataText tone="brand" weight="bold" size={compact ? 'xs' : undefined} numberOfLines={1}>{targetSummary}</DataText>
        {!compact ? <Text tone="secondary" size="xs">{locale === 'fr' ? `Bois environ ${waterRhythm} ml toutes les 10 min` : `Drink about ${waterRhythm} ml every 10 min`}</Text> : null}
      </View>
      <TouchableOpacity
        accessibilityLabel={t.planSummary.share}
        disabled={sharing}
        onPress={() => void handleShare()}
        style={[styles.shareButton, compact && styles.shareButtonCompact, sharing && styles.disabled]}
      >
        <Ionicons name={sharing ? 'hourglass-outline' : 'share-social-outline'} size={18} color={Colors.textOnBrand} />
        {!compact ? <Text weight="bold" style={styles.shareText}>{sharing ? t.planSummary.shareLinkCreating : t.planSummary.share}</Text> : null}
      </TouchableOpacity>
    </View>
  );

  return (
    <>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: contentTopInset }]}
        keyboardShouldPersistTaps="handled"
        onScroll={(event) => {
          const visible = event.nativeEvent.contentOffset.y >= stickyRevealOffset + (topNotice ? topNoticeHeightRef.current : 0);
          setStickyVisible((current) => current === visible ? current : visible);
          onScroll(event);
        }}
        scrollEventThrottle={16}
        style={styles.screen}
      >
        {topNotice ? (
          <View onLayout={(event) => { topNoticeHeightRef.current = event.nativeEvent.layout.height + 16; }}>
            {topNotice}
          </View>
        ) : null}
        <View
          accessibilityElementsHidden={stickyVisible}
          importantForAccessibility={stickyVisible ? 'no-hide-descendants' : 'auto'}
          pointerEvents={stickyVisible ? 'none' : 'auto'}
          style={stickyVisible && styles.hiddenIntro}
        >
          {targetActions()}
        </View>
        <TouchableOpacity activeOpacity={0.9} onPress={openPicker} style={styles.departureCard}>
          <View style={styles.departureCopy}>
            <Text tone="secondary" size="xs" weight="semibold">{locale === 'fr' ? 'Ton départ' : 'Your start'}</Text>
            <DataText tone="brand" size="2xl" weight="bold">{departureReady ? formatClock(departureTime) : '—'}</DataText>
            {officialDepartureTime ? <Text tone="secondary" size="xs">{locale === 'fr' ? 'Départ officiel' : 'Official start'} {formatClock(officialDepartureTime)}</Text> : null}
            {departureDelta ? <Text tone="brand" size="xs" weight="semibold">{departureDelta}</Text> : null}
          </View>
          <ActionButton onPress={openPicker} size="sm" variant="outline">{t.planSummary.changeDepartureTime}</ActionButton>
        </TouchableOpacity>
        <View style={styles.section}>
          <Text weight="bold" style={styles.sectionTitle}>{t.planSummary.packList}</Text>
          <View style={styles.packTotals}>
            <MetricTile label={t.planSummary.carbs} style={styles.packTotal} tone="brand" unit="g" value={Math.round(summary.totalCarbsG)} />
            <MetricTile label={t.planSummary.sodium} style={styles.packTotal} tone="brand" unit="mg" value={Math.round(summary.totalSodiumMg)} />
          </View>
          {summary.productTotals.length ? <View style={styles.listCard}>{summary.productTotals.map((product) => <ProductLine key={product.productId} product={product} />)}</View> : <View style={styles.emptyCard}><Text tone="secondary">{t.planSummary.noProducts}</Text></View>}
        </View>
        <View style={styles.section}>
          <Text weight="bold" style={styles.sectionTitle}>{t.planSummary.crewPlan}</Text>
          <View style={styles.checkpoints}>{summary.checkpoints.map((checkpoint) => <CheckpointCard checkpoint={checkpoint} departureTime={departureTime} key={`${checkpoint.index}-${checkpoint.name}`} summary={summary} weather={weatherLines.get(checkpoint.index)} />)}</View>
          <CourseWeatherPlanNote display={weatherDisplay} hasPassageWeather={hasPassageWeather} stale={courseWeather.stale} />
        </View>
        {ownedShareId ? (
          <View style={styles.section}>
            <Text weight="bold" style={styles.sectionTitle}>
              {t.planFollow.followedBy.replace('{count}', String(shareFollowers.length))}
            </Text>
            {shareFollowers.map((follower) => (
              <View key={follower.id} style={styles.followerRow}>
                <View style={styles.productMain}>
                  <Text weight="semibold">
                    {follower.displayName || follower.nickname || t.planFollow.anonymousFollower}
                  </Text>
                </View>
                <Button variant="ghost" onPress={() => void handleRemoveFollower(follower.id)}>{t.planFollow.removeFollower}</Button>
              </View>
            ))}
            <Button disabled={shareRevoked} variant="ghost" onPress={handleRevokeShare}>{t.planFollow.revokeLink}</Button>
          </View>
        ) : null}
        <View style={styles.bottomSpacer} />
      </ScrollView>
      <PlanWorkspaceStickyBar top={stickyTopInset} visible={stickyVisible} testID="plan-recap-sticky-actions">
        {targetActions(true)}
      </PlanWorkspaceStickyBar>
      <Modal visible={pickerVisible} transparent animationType="fade" onRequestClose={() => setPickerVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={[styles.modalScroll, { paddingTop: Math.max(24, insets.top), paddingBottom: Math.max(24, insets.bottom) }]} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.modalCard}>
              <Text accessibilityRole="header" weight="bold" style={styles.sectionTitle}>{locale === 'fr' ? 'Changer ton départ' : 'Change your start'}</Text>
              {startWaves.length > 0 ? (
                <View style={styles.waveList}>
                  {startWaves.map((wave) => (
                    <TouchableOpacity key={wave.id} onPress={() => selectDepartureClock(wave.startTime)} style={styles.waveButton}>
                      <View style={styles.productMain}><Text weight="semibold">{wave.name}</Text><Text tone="secondary" size="xs">{locale === 'fr' ? 'SAS de départ' : 'Start wave'}</Text></View>
                      <DataText tone="brand" weight="bold">{wave.startTime}</DataText>
                    </TouchableOpacity>
                  ))}
                  <Text tone="secondary" size="xs" style={styles.orLabel}>{locale === 'fr' ? 'ou une autre heure' : 'or another time'}</Text>
                </View>
              ) : null}
              <View style={styles.timeRow}>
                <TextInput accessibilityLabel="HH" inputAccessoryViewID="pace-yourself-numeric-keyboard" keyboardType="number-pad" maxLength={2} onChangeText={(value) => setPickerHour(value.replace(/\D/g, '').slice(0, 2))} style={styles.timeInput} value={pickerHour} />
                <DataText size="2xl" weight="bold">:</DataText>
                <TextInput accessibilityLabel="MM" inputAccessoryViewID="pace-yourself-numeric-keyboard" keyboardType="number-pad" maxLength={2} onChangeText={(value) => setPickerMinute(value.replace(/\D/g, '').slice(0, 2))} style={styles.timeInput} value={pickerMinute} />
              </View>
              <TouchableOpacity onPress={confirmPicker} style={styles.primaryButton}><Text weight="bold" style={styles.shareText}>{t.common.confirm}</Text></TouchableOpacity>
              {officialDepartureTime ? <TouchableOpacity onPress={resetOfficialDeparture} style={styles.cancelButton}><Text tone="brand" weight="bold">{locale === 'fr' ? 'Revenir au départ officiel' : 'Reset to official start'}</Text></TouchableOpacity> : null}
              <TouchableOpacity onPress={() => setPickerVisible(false)} style={styles.cancelButton}><Text weight="bold">{t.common.cancel}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { gap: 16, paddingHorizontal: 16, paddingBottom: 16 },
  recapIntro: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: Colors.brandBorder, backgroundColor: Colors.brandSurface, padding: 14 },
  recapIntroCompact: { minHeight: 54, borderWidth: 0, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7 },
  hiddenIntro: { opacity: 0 },
  shareButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 22, backgroundColor: Colors.brandPrimary, paddingHorizontal: 14 },
  shareButtonCompact: { width: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 0 },
  shareText: { color: Colors.textOnBrand },
  disabled: { opacity: 0.65 },
  departureCard: { minHeight: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, padding: 16 },
  departureCopy: { flex: 1, minWidth: 0, gap: 3 },
  section: { gap: 10 },
  packTotals: { flexDirection: 'row', gap: 10 },
  packTotal: { flex: 1 },
  sectionTitle: { fontSize: 20, lineHeight: 25 },
  listCard: { overflow: 'hidden', borderRadius: 16, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  emptyCard: { borderRadius: 14, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, padding: 14 },
  productLine: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingHorizontal: 14, paddingVertical: 10 },
  productMain: { flex: 1, minWidth: 0, gap: 4 },
  productMeta: { minWidth: 80, alignItems: 'flex-end', gap: 4 },
  checkpoints: { gap: 10 },
  checkpointCard: { gap: 12, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, padding: 14 },
  assistanceCard: { borderColor: Colors.brandBorder, backgroundColor: Colors.brandSurface },
  mutedCard: { backgroundColor: Colors.surfaceMuted, opacity: 0.78 },
  checkpointHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkpointTitle: { fontSize: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, backgroundColor: Colors.surfaceSecondary, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11 },
  compactProducts: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  followerRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, padding: 10 },
  productPill: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, backgroundColor: Colors.surfaceSecondary, paddingHorizontal: 10, paddingVertical: 6 },
  productPillText: { flexShrink: 1 },
  bottomSpacer: { height: 24 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  modalScroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  modalCard: { gap: 16, borderRadius: 20, backgroundColor: Colors.surface, padding: 20 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  timeInput: { width: 82, minHeight: 58, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, color: Colors.textPrimary, fontSize: 24, textAlign: 'center' },
  waveList: { gap: 8 },
  waveButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.brandBorder, backgroundColor: Colors.brandSurface, paddingHorizontal: 14, paddingVertical: 8 },
  orLabel: { textAlign: 'center', paddingTop: 2 },
  primaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: Colors.brandPrimary },
  cancelButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
