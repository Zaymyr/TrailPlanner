import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Field } from '../../../components/themed/Field';
import { IconAction } from '../../../components/themed/IconAction';
import { Text } from '../../../components/themed/Text';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { isRunnerProfileReady, type RunnerProfileValues } from '../../../lib/runnerProfileFields';
import { DEFAULT_PLAN_VALUES, type PlanFormValues, type ElevationPoint } from '../../../components/PlanForm';
import { AppHeaderTitle } from '../../../components/navigation/AppHeaderTitle';
import { PlanLoadingScreen } from '../../../components/PlanLoadingScreen';
import { RaceSelector } from '../../../components/RaceSelector';
import { Colors } from '../../../constants/colors';
import { useGuestAccountPrompt } from '../../../hooks/useGuestAccountPrompt';
import { useI18n } from '../../../lib/i18n';
import { ensureAppSession, isAnonymousSession } from '../../../lib/appSession';
import { noteReviewPlanCreated } from '../../../lib/appReview';
import { captureAnalyticsEvent } from '../../../lib/posthog';
import { fetchRaceAidStations, fetchRaceElevationProfile } from '../../../lib/raceProfile';
import { readFlatPaceParam } from '../../../lib/raceResult';
import { clearUnfinishedPlanReminder } from '../../../lib/reminderNotifications';
import { supabase } from '../../../lib/supabase';
import { completeOnboarding } from '../../../lib/onboardingStatus';
import { parseRunnerProfile } from '../../../lib/runnerProfile';
import { splitLabelUnit } from '../../../lib/fieldLabel';
import { consumeAuthIntent, peekAuthIntent, rememberAuthIntent } from '../../../lib/authIntent';
import { catalogOriginHref, racebookOriginHref, resolveGuestPromptExit } from '../../../lib/guestAccountPrompt';

/** Clears the plan intent stored for this race when the guest leaves the wall without an account. */
async function forgetPlanIntent(raceId: string) {
  const intent = await peekAuthIntent();
  if (intent?.kind === 'plan' && intent.raceId === raceId) await consumeAuthIntent();
}

type RaceInfo = {
  id: string;
  name: string;
  distance_km: number;
  elevation_gain_m: number;
};

type UserPlanDefaultsProfile = {
  water_bag_liters?: number | null;
  comfortable_flat_pace_min_per_km?: number | null;
  default_carbs_g_per_hour?: number | null;
  default_water_ml_per_hour?: number | null;
  default_sodium_mg_per_hour?: number | null;
};

function buildDefaultPlanValues(profileDefaults: UserPlanDefaultsProfile | null | undefined): PlanFormValues {
  const nextValues: PlanFormValues = {
    ...DEFAULT_PLAN_VALUES,
  };

  const comfortableFlatPaceMinPerKm = profileDefaults?.comfortable_flat_pace_min_per_km;
  if (typeof profileDefaults?.water_bag_liters === 'number' && Number.isFinite(profileDefaults.water_bag_liters) && profileDefaults.water_bag_liters >= 0) nextValues.waterBagLiters = profileDefaults.water_bag_liters;
  if (
    typeof comfortableFlatPaceMinPerKm === 'number' &&
    Number.isFinite(comfortableFlatPaceMinPerKm) &&
    comfortableFlatPaceMinPerKm > 0
  ) {
    const totalSeconds = Math.round(comfortableFlatPaceMinPerKm * 60);
    nextValues.paceType = 'pace';
    nextValues.paceMinutes = Math.floor(totalSeconds / 60);
    nextValues.paceSeconds = totalSeconds % 60;
    nextValues.speedKph = Number((60 / comfortableFlatPaceMinPerKm).toFixed(1));
  }

  if (
    typeof profileDefaults?.default_carbs_g_per_hour === 'number' &&
    Number.isFinite(profileDefaults.default_carbs_g_per_hour) &&
    profileDefaults.default_carbs_g_per_hour >= 0
  ) {
    nextValues.targetIntakePerHour = profileDefaults.default_carbs_g_per_hour;
  }

  if (
    typeof profileDefaults?.default_water_ml_per_hour === 'number' &&
    Number.isFinite(profileDefaults.default_water_ml_per_hour) &&
    profileDefaults.default_water_ml_per_hour >= 0
  ) {
    nextValues.waterIntakePerHour = profileDefaults.default_water_ml_per_hour;
  }

  if (
    typeof profileDefaults?.default_sodium_mg_per_hour === 'number' &&
    Number.isFinite(profileDefaults.default_sodium_mg_per_hour) &&
    profileDefaults.default_sodium_mg_per_hour >= 0
  ) {
    nextValues.sodiumIntakePerHour = profileDefaults.default_sodium_mg_per_hour;
  }

  return nextValues;
}

function buildPlannerValues(values: PlanFormValues) {
  return {
    raceDistanceKm: values.raceDistanceKm,
    elevationGain: values.elevationGain,
    fatigueLevel: values.fatigueLevel,
    paceType: values.paceType,
    paceMinutes: values.paceMinutes,
    paceSeconds: values.paceSeconds,
    speedKph: values.speedKph,
    targetIntakePerHour: values.targetIntakePerHour,
    waterIntakePerHour: values.waterIntakePerHour,
    sodiumIntakePerHour: values.sodiumIntakePerHour,
    waterBagLiters: values.waterBagLiters,
    startSupplies: [],
    segments: values.sectionSegments,
    sectionSegments: values.sectionSegments,
    aidStations: values.aidStations.map((station) => ({
      name: station.name,
      distanceKm: station.distanceKm,
      ...(station.sourceAidStationId ? { sourceAidStationId: station.sourceAidStationId } : {}),
      waterRefill: station.waterRefill !== false,
      solidRefill: station.solidRefill !== false,
      assistanceAllowed: station.assistanceAllowed !== false,
      pauseMinutes: station.pauseMinutes ?? 0,
      supplies: [],
    })),
  };
}

export default function NewPlanScreen() {
  const { raceId, catalogRaceId, catalogEventId, onboarding, racebookTab, racebookCourseTab, targetAidStationId, flatPace } = useLocalSearchParams<{
    raceId?: string;
    catalogRaceId?: string;
    /** The catalog event sheet that opened plan creation: leaving the guest wall reopens it. */
    catalogEventId?: string;
    onboarding?: 'plan';
    racebookTab?: string;
    racebookCourseTab?: string;
    targetAidStationId?: string;
    /** Flat pace (min/km) from the runner's last race: this plan starts from it, the profile is untouched. */
    flatPace?: string;
  }>();
  const flatPaceMinPerKm = readFlatPaceParam(flatPace);
  const resolvedRaceId = raceId ?? catalogRaceId ?? null;
  const planCreationSource = catalogRaceId && flatPaceMinPerKm ? 'race_result' : catalogRaceId ? 'catalog' : raceId ? 'preselected_race' : 'selector';
  const router = useRouter();
  const { t } = useI18n();
  const isFocused = useIsFocused();
  const promptGuestAccount = useGuestAccountPrompt();
  const originHref = useMemo(
    () => racebookOriginHref({ raceId, racebookTab, racebookCourseTab }),
    [raceId, racebookCourseTab, racebookTab],
  );

  // Computed once: the nonce makes the catalog reopen the event sheet on return.
  const catalogHref = useMemo(
    () => catalogOriginHref({ eventId: catalogEventId, nonce: Date.now() }),
    [catalogEventId],
  );

  // Single way out of plan creation: header back, hardware back and the guest wall.
  const exitPlanCreation = useCallback(() => {
    const exit = resolveGuestPromptExit({
      source: 'plan_creation',
      canGoBack: router.canGoBack(),
      originHref,
      catalogOriginHref: catalogHref,
    });
    if (exit.kind === 'back') router.back();
    else if (exit.kind === 'replace') router.replace(exit.href as never);
    else if (exit.kind === 'navigate') router.navigate(exit.href as never);
  }, [catalogHref, originHref, router]);

  const [selectedRace, setSelectedRace] = useState<RaceInfo | null>(null);
  const [loading, setLoading] = useState(Boolean(resolvedRaceId));
  const [loadingPlanName, setLoadingPlanName] = useState<string | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(0.08);
  const [openingExistingPlan, setOpeningExistingPlan] = useState(false);
  const [showRaceSelector, setShowRaceSelector] = useState(!resolvedRaceId);
  const [userId, setUserId] = useState<string | null>(null);
  const [profileStepVisible, setProfileStepVisible] = useState(false);
  const pendingProfilePlan = useRef<{ race: RaceInfo; values: PlanFormValues; elevation: ElevationPoint[] } | null>(null);
  const [profileDraft, setProfileDraft] = useState({ firstName: '', pace: '', water: '1.5', carbs: '60', birthDate: '', height: '', weight: '', utmb: '' });
  // False once the screen lost focus, so a late wall never opens over another screen.
  const focusedRef = useRef(false);

  // The guest stays on the loading screen (race name visible) under the account sheet.
  const showGuestPlanWall = useCallback(
    async (race: RaceInfo) => {
      if (!focusedRef.current) return;
      await rememberAuthIntent({ kind: 'plan', raceId: race.id });
      if (!focusedRef.current) {
        await forgetPlanIntent(race.id);
        return;
      }
      setShowRaceSelector(false);
      setLoadingPlanName(race.name);
      setLoading(true);
      promptGuestAccount({
        source: 'plan_creation',
        title: t.plans.guestPlanSheetTitle,
        message: t.plans.guestPlanSheetBody,
        onDismiss: () => {
          void forgetPlanIntent(race.id);
          exitPlanCreation();
        },
      });
    },
    [exitPlanCreation, promptGuestAccount, t.plans.guestPlanSheetBody, t.plans.guestPlanSheetTitle],
  );

  const openPlan = useCallback(async (planId: string, showHelp = false, created = false) => {
    if (onboarding === 'plan') await completeOnboarding('plan');
    const params = new URLSearchParams();
    if (showHelp) params.set('showHelp', '1');
    // A brand-new plan opens with the one-off summit celebration.
    if (created && !showHelp) params.set('created', '1');
    if (racebookTab) params.set('racebookTab', racebookTab);
    if (racebookCourseTab) params.set('racebookCourseTab', racebookCourseTab);
    if (targetAidStationId) params.set('targetAidStationId', targetAidStationId);
    const query = params.toString();
    router.replace(`/(app)/plan/${planId}/edit${query ? `?${query}` : ''}`);
  }, [onboarding, racebookCourseTab, racebookTab, router, targetAidStationId]);

  const findExistingPlanId = useCallback(async (uid: string, raceId: string) => {
    const { data, error } = await supabase
      .from('race_plans')
      .select('id')
      .eq('user_id', uid)
      .eq('race_id', raceId)
      .maybeSingle();
    if (error) throw error;
    return data?.id ?? null;
  }, []);

  const createPlanDraft = useCallback(
    async (race: RaceInfo, seedValues: PlanFormValues, elevationProfile: ElevationPoint[]) => {
      setLoading(true);
      setLoadingPlanName(race.name);
      setLoadingProgress(0.9);

      const session = await ensureAppSession();
      const uid = session?.user?.id;

      if (!uid) {
        setLoading(false);
        router.replace('/(auth)/login');
        return;
      }

      // A plan is a personalized product. Guests may browse races, but must
      // create/sign into a real account before any durable plan is inserted.
      if (isAnonymousSession(session)) {
        await showGuestPlanWall(race);
        return;
      }

      const existingPlanId = await findExistingPlanId(uid, race.id);
      if (existingPlanId) {
        setOpeningExistingPlan(true);
        setLoadingProgress(1);
        await openPlan(existingPlanId, onboarding === 'plan');
        return;
      }

      const profileResult = await supabase.from('user_profiles').select('full_name,birth_date,height_cm,weight_kg,water_bag_liters,utmb_index,comfortable_flat_pace_min_per_km,default_carbs_g_per_hour').eq('user_id', uid).maybeSingle();
      const profile = profileResult.data as RunnerProfileValues | null;
      const firstName = typeof profile?.full_name === 'string' ? profile.full_name.split(' ')[0] : '';
      const pace = typeof profile?.comfortable_flat_pace_min_per_km === 'number' ? String(profile.comfortable_flat_pace_min_per_km) : '';
      const water = typeof profile?.water_bag_liters === 'number' ? String(profile.water_bag_liters) : '';
      const carbs = typeof profile?.default_carbs_g_per_hour === 'number' ? String(profile.default_carbs_g_per_hour) : '';
      if (!isRunnerProfileReady(profile)) {
        pendingProfilePlan.current = { race, values: seedValues, elevation: elevationProfile };
        setProfileDraft({ firstName, pace, water, carbs, birthDate: String(profile?.birth_date ?? ''), height: String(profile?.height_cm ?? ''), weight: String(profile?.weight_kg ?? ''), utmb: String(profile?.utmb_index ?? '') });
        setProfileStepVisible(true);
        setLoading(false);
        return;
      }

      const plannerValues = buildPlannerValues(seedValues);
      const { data, error } = await supabase
        .from('race_plans')
        .insert({
          user_id: uid,
          name: seedValues.name,
          planner_values: plannerValues,
          elevation_profile: elevationProfile,
          race_id: race.id,
        })
        .select('id')
        .single();

      if (error?.code === '23505') {
        const concurrentPlanId = await findExistingPlanId(uid, race.id).catch(() => null);
        if (concurrentPlanId) {
          setOpeningExistingPlan(true);
          setLoadingProgress(1);
          await openPlan(concurrentPlanId, onboarding === 'plan');
          return;
        }
      }

      if (error || !data?.id) {
        setLoading(false);
        setLoadingProgress(0.08);
        setShowRaceSelector(!resolvedRaceId);
        Alert.alert(t.common.error, error?.message ?? t.common.error);
        return;
      }

      await clearUnfinishedPlanReminder();

      await noteReviewPlanCreated();
      captureAnalyticsEvent('plan created', {
        source: planCreationSource,
        aid_station_count: seedValues.aidStations.length,
        distance_km: race.distance_km,
        elevation_gain_m: race.elevation_gain_m,
      });
      if (onboarding === 'plan') {
        const { error: legacyOnboardingError } = await supabase
          .from('user_profiles')
          .update({ onboarding_completed_at: new Date().toISOString() })
          .eq('user_id', uid);
        if (legacyOnboardingError) {
          console.warn('Unable to update legacy onboarding completion marker', legacyOnboardingError);
        }
        await openPlan(data.id, true);
        return;
      }
      await openPlan(data.id, false, true);
    },
    [
      findExistingPlanId,
      onboarding,
      openPlan,
      planCreationSource,
      resolvedRaceId,
      router,
      showGuestPlanWall,
      t.common.error,
    ],
  );

  const loadRaceSeed = useCallback(async () => {
    setLoading(true);
    setLoadingProgress(0.12);
    setLoadingPlanName(null);

    const session = await ensureAppSession();
    const uid = session?.user?.id ?? null;
    setUserId(uid);
    const isGuest = isAnonymousSession(session);

    // Arriving here as an account fulfils the plan intent stored before the wall: consume it once.
    if (uid && !isGuest) {
      const intent = await peekAuthIntent();
      if (intent?.kind === 'plan') await consumeAuthIntent();
    }

    let defaultPlanValues = DEFAULT_PLAN_VALUES;
    if (uid && !isGuest) {
      const profileResult = await supabase
        .from('user_profiles')
        .select('water_bag_liters, comfortable_flat_pace_min_per_km, default_carbs_g_per_hour, default_water_ml_per_hour, default_sodium_mg_per_hour')
        .eq('user_id', uid)
        .maybeSingle();

      const profile = profileResult.data as UserPlanDefaultsProfile | null;
      defaultPlanValues = buildDefaultPlanValues(
        flatPaceMinPerKm ? { ...profile, comfortable_flat_pace_min_per_km: flatPaceMinPerKm } : profile,
      );
    }

    if (!resolvedRaceId) {
      setSelectedRace(null);
      setLoading(false);
      setLoadingProgress(0.9);
      setShowRaceSelector(true);
      return;
    }

    setLoadingProgress(0.24);
    const raceResultPromise = supabase
      .from('races')
      .select('id, name, distance_km, elevation_gain_m')
      .eq('id', resolvedRaceId)
      .single();

    if (isGuest) {
      // Guests never reach the plan inputs: show the wall as soon as the race name is known.
      const { data: guestRace, error: guestRaceError } = await raceResultPromise;
      if (!guestRaceError && guestRace) {
        setSelectedRace(guestRace as RaceInfo);
        await showGuestPlanWall(guestRace as RaceInfo);
        return;
      }
      setSelectedRace(null);
      setLoading(false);
      setShowRaceSelector(true);
      return;
    }

    const elevationProfilePromise = fetchRaceElevationProfile(resolvedRaceId);
    const aidStationsPromise = fetchRaceAidStations(resolvedRaceId);

    const { data, error } = await raceResultPromise;

    if (!error && data) {
      setLoadingPlanName((data as RaceInfo).name);
      setLoadingProgress(0.52);
    }

    const [elevationProfile, aidStations] = await Promise.all([elevationProfilePromise, aidStationsPromise]);
    setLoadingProgress(0.82);

    if (!error && data) {
      const race = data as RaceInfo;
      setSelectedRace(race);
      setShowRaceSelector(false);

      await createPlanDraft(
        race,
        {
          ...defaultPlanValues,
          name: race.name,
          raceDistanceKm: race.distance_km,
          elevationGain: race.elevation_gain_m,
          aidStations,
        },
        elevationProfile,
      );
      return;
    }

    setSelectedRace(null);
    setLoading(false);
    setShowRaceSelector(true);
  }, [createPlanDraft, flatPaceMinPerKm, resolvedRaceId, showGuestPlanWall]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      void loadRaceSeed();
      // Tabs keep this screen mounted: the hardware back listener lives only while it is focused.
      // Open modals (account sheet, race selector, profile step) handle back before it.
      const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => {
        exitPlanCreation();
        return true;
      });

      return () => {
        focusedRef.current = false;
        backSubscription.remove();
        setSelectedRace(null);
        setLoadingPlanName(null);
        setLoadingProgress(0.08);
        setLoading(Boolean(resolvedRaceId));
        setShowRaceSelector(!resolvedRaceId);
      };
    }, [
      exitPlanCreation,
      loadRaceSeed,
      resolvedRaceId,
    ]),
  );

  const handleRaceSelected = useCallback(
    async (race: RaceInfo) => {
      setLoading(true);
      setLoadingPlanName(race.name);
      setLoadingProgress(0.22);
      setSelectedRace(race);
      setShowRaceSelector(false);

      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData?.session?.user?.id ?? userId;
      setUserId(uid);

      let defaultPlanValues = DEFAULT_PLAN_VALUES;
      if (uid) {
        const profileResult = await supabase
          .from('user_profiles')
          .select('water_bag_liters, comfortable_flat_pace_min_per_km, default_carbs_g_per_hour, default_water_ml_per_hour, default_sodium_mg_per_hour')
          .eq('user_id', uid)
          .maybeSingle();

        defaultPlanValues = buildDefaultPlanValues(profileResult.data as UserPlanDefaultsProfile | null);
      }

      setLoadingProgress(0.42);
      const [elevationProfile, aidStations] = await Promise.all([
        fetchRaceElevationProfile(race.id),
        fetchRaceAidStations(race.id),
      ]);
      setLoadingProgress(0.82);

      await createPlanDraft(
        race,
        {
          ...defaultPlanValues,
          name: race.name,
          raceDistanceKm: race.distance_km,
          elevationGain: race.elevation_gain_m,
          aidStations,
        },
        elevationProfile,
      );
    },
    [createPlanDraft, userId],
  );

  const headerOptions = {
    headerStyle: { backgroundColor: Colors.background },
    headerTintColor: Colors.textPrimary,
    headerShadowVisible: false,
    headerTitleAlign: 'left' as const,
    headerLeft: () => (
      <IconAction
        accessibilityLabel={t.common.back}
        onPress={exitPlanCreation}
        style={styles.headerBackButton}
        testID="plan-new-back"
        variant="back"
      />
    ),
  };
  // Light screen: dark status bar icons, only while focused (Tabs keep this screen mounted).
  const statusBar = isFocused ? <StatusBar style="dark" /> : null;

  if (loading) {
    const visiblePlanName = loadingPlanName ?? selectedRace?.name ?? null;

    return (
      <>
        <Stack.Screen
          options={{
            ...headerOptions,
            headerTitle: () => <AppHeaderTitle title={t.plans.newPlan} />,
          }}
        />
        {statusBar}
        <PlanLoadingScreen
          planName={visiblePlanName}
          progress={loadingProgress}
          variant={openingExistingPlan ? 'edit' : 'create'}
        />
      </>
    );
  }

  return (
    <>
      {statusBar}
      <Stack.Screen
        options={{
          ...headerOptions,
          headerTitle: () => (
            <AppHeaderTitle
              title={selectedRace ? `${t.plans.newPlanForRace} ${selectedRace.name}` : t.plans.newPlan}
            />
          ),
        }}
      />

      <RaceSelector
        visible={showRaceSelector}
        onClose={() => {
          if (!selectedRace) {
            router.back();
          } else {
            setShowRaceSelector(false);
          }
        }}
        onSelect={handleRaceSelected}
        userId={userId}
      />

      <Modal visible={profileStepVisible} transparent animationType="slide" onRequestClose={() => setProfileStepVisible(false)}>
        <View style={styles.profileBackdrop}>
          <ScrollView style={styles.profileCard} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
            <Text style={styles.profileTitle}>Ton profil de course</Text>
            <Text style={styles.profileHint}>Ces informations personnalisent ton estimation.</Text>
            {([['firstName','Prénom *'],['pace','Allure confortable (min/km) *'],['water','Volume poche à eau (L) *'],['carbs','Cible glucidique (g/h) *'],['birthDate','Date de naissance'],['height','Taille (cm)'],['weight','Poids (kg)'],['utmb','Indice UTMB']] as const).map(([key,label]) => {
              const field = splitLabelUnit(label);
              return <Field key={key} accessibilityLabel={label} containerStyle={styles.profileField} keyboardType={key === 'firstName' || key === 'birthDate' ? 'default' : 'decimal-pad'} label={field.label} onChangeText={(value) => setProfileDraft((current) => ({ ...current, [key]: value }))} placeholder={key === 'birthDate' ? 'AAAA-MM-JJ' : undefined} unit={field.unit} value={profileDraft[key]} />;
            })}
            <Pressable style={styles.profileButton} onPress={async () => {
              if (!profileDraft.firstName.trim() || !profileDraft.pace.trim() || !profileDraft.water.trim() || !profileDraft.carbs.trim() || !userId) { Alert.alert(t.common.error, 'Renseigne les champs obligatoires.'); return; }
              const profile = parseRunnerProfile(profileDraft);
              if (!profile) { Alert.alert(t.common.error, 'Vérifie les valeurs et la date de naissance (AAAA-MM-JJ).'); return; }
              const update = await supabase.from('user_profiles').update(profile).eq('user_id', userId);
              if (update.error) { Alert.alert(t.common.error, update.error.message); return; }
              setProfileStepVisible(false);
              const pending = pendingProfilePlan.current;
              pendingProfilePlan.current = null;
              if (pending) {
                const defaults = buildDefaultPlanValues(profile);
                void createPlanDraft(pending.race, { ...pending.values, paceType: defaults.paceType, paceMinutes: defaults.paceMinutes, paceSeconds: defaults.paceSeconds, speedKph: defaults.speedKph, waterBagLiters: profile.water_bag_liters, targetIntakePerHour: profile.default_carbs_g_per_hour }, pending.elevation);
              } else void loadRaceSeed();
            }}><Text style={styles.profileButtonText}>Continuer</Text></Pressable>
          </ScrollView>
        </View>
      </Modal>

    </>
  );
}

const styles = StyleSheet.create({
  headerBackButton: { marginLeft: 4 },
  profileBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  profileCard: { backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 },
  profileTitle: { color: Colors.textPrimary, fontSize: 22, fontWeight: '700' },
  profileHint: { color: Colors.textSecondary, marginBottom: 4 },
  profileField: { marginBottom: 10 },
  profileButton: { backgroundColor: Colors.brandPrimary, borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 4 },
  profileButtonText: { color: Colors.textOnBrand, fontWeight: '700' },
});
