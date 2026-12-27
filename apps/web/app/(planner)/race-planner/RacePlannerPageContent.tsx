"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { buildElevationSpread } from "@trailplanner/shared";
import { z } from "zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Button } from "../../../components/ui/button";
import { useI18n } from "../../i18n-provider";
import { useProductSelection } from "../../hooks/useProductSelection";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Locale, RacePlannerTranslations } from "../../../locales/types";
import type { ElevationPoint, FormValues, OrganizerAidStationProductSuggestion, StationSupply } from "./types";
import { defaultFuelType } from "../../../lib/fuel-types";
import type { FuelProduct } from "../../../lib/product-types";
import { rememberPendingCheckout } from "../../../lib/checkout-return";
import { readFunnelSourceRace } from "../../../lib/race-funnel-source";
import { fetchUserProfile } from "../../../lib/profile-client";
import { isUserProfileReady, type UserProfile } from "../../../lib/profile-types";
import { mapProductToSelection } from "../../../lib/product-preferences";
import { RacePlannerLayout } from "../../../components/race-planner/RacePlannerLayout";
import { CoursePlanWeather } from "../../../components/course-weather/CoursePlanWeather";
import { CourseTerrainBlock } from "../../../components/course-terrain/CourseTerrainBlock";
import { RaceCatalogModal } from "./components/RaceCatalogModal";
import { RaceSelector } from "../../../components/race-planner/RaceSelector";
import { PlanSaveBar } from "../../../components/race-planner/PlanSaveBar";
import { PlanPrimaryContent } from "./components/PlanPrimaryContent";
import { PlannerRightPanel } from "./components/PlannerRightPanel";
import { PlannerSetupSteps, type PlannerSetupStepId } from "./components/PlannerSetupSteps";
import { PlannerLanding } from "./components/PlannerLanding";
import { ChronologyView } from "../../../components/race-planner/plan-views";
import { alignChronologyToSections, buildPlanChronology } from "../../../lib/plan-chronology";
import { GuestSaveBanner } from "../../../components/GuestSaveBanner";
import { CommandCenter } from "../../../components/race-planner/CommandCenter";
import { useVerifiedSession } from "../../hooks/useVerifiedSession";
import { PageLoadingSkeleton } from "../../../components/PageLoadingSkeleton";
import {
  clearRacePlannerDraft,
  getRacePlannerDraftKey,
  readRacePlannerDraft,
  writeRacePlannerDraft,
  writeRacePlannerStorage,
} from "../../../lib/race-planner-storage";
import { formatMinutes } from "./utils/format";
import { minutesPerKm, paceToSpeedKph, speedToPace } from "./utils/pacing";
import { buildPlannerGpx, parseGpx } from "./utils/gpx";
import {
  dedupeAidStations,
  sanitizeAidStations,
  sanitizeElevationProfile,
  sanitizePlannerValues,
  sanitizeSectionSegments,
  sanitizeSegmentPlan,
} from "./utils/plan-sanitizers";
import { keepCatalogAidStationsOnGpxImport, resolvePreviewElevationGain } from "./utils/catalog-preview";
import { buildSegments } from "./utils/segments";
import { buildFuelProductEstimates, buildRaceTotals, type FuelProductEstimate } from "./utils/nutrition";
import { CourseProfileSection } from "./components/CourseProfileSection";
import { usePlannerState } from "./hooks/usePlannerState";
import { useRacePlan } from "./hooks/useRacePlan";
import { PrintablePlanV2 } from "./components/print/PrintablePlanV2";
import { addSuppliesToInventory, consumeInventoryForTargets } from "../../../components/race-planner/carryoverNutrition";
import { trackPlanExported, trackRunnerCheckoutStarted } from "../../../lib/product-analytics";
import type { RunnerPlanAccess } from "../../../lib/runner-access";
import { RunnerProfileStep } from "./components/RunnerProfileStep";
import { QuickRaceEstimate } from "./components/QuickRaceEstimate";
import { EstimateJourney, type EstimateJourneyStep } from "./components/EstimateJourney";
import {
  PLAN_SAMPLE_EDITABLE_ITEM_COUNT,
  PlanSampleBanner,
  PlanSampleLockedCta,
  VisitorPlanRecap,
  VisitorPlanUnlockBar,
  focusPlanSampleCta,
} from "./components/PlanSample";
import { useRunnerPrice } from "../../hooks/useRunnerPrice";
import { trackGoogleAnalyticsEvent } from "../../../lib/google-analytics";
import { buildAuthHref, rememberRunnerReturnPath } from "../../../lib/organizer-acquisition";
import { RunnerAppBridge } from "../../courses/_components/RunnerAppBridge";
import { applyFuelProductPowderDoses } from "../../../lib/powder-dosing";
import { PowderDosesPanel } from "./components/PowderDosesPanel";

type CatalogRaceSummary = {
  id: string;
  name: string;
  slug: string;
  distanceKm: number | null;
  elevationGainM: number | null;
  date: string | null;
};

type StripeInterval = "day" | "week" | "month" | "year";

const stripePriceResponseSchema = z.object({
  price: z.object({
    currency: z.string().min(1),
    unitAmount: z.number().nonnegative(),
    interval: z.enum(["day", "week", "month", "year"]).nullable(),
    intervalCount: z.number().int().positive().nullable().optional().default(null),
  }),
});

const intervalLabels: Record<Locale, Record<StripeInterval, { singular: string; plural: string }>> = {
  en: {
    day: { singular: "day", plural: "days" },
    week: { singular: "week", plural: "weeks" },
    month: { singular: "month", plural: "months" },
    year: { singular: "year", plural: "years" },
  },
  fr: {
    day: { singular: "jour", plural: "jours" },
    week: { singular: "semaine", plural: "semaines" },
    month: { singular: "mois", plural: "mois" },
    year: { singular: "an", plural: "ans" },
  },
};

const formatAidStationName = (template: string, index: number) =>
  template.replace("{index}", String(index));

const formatIntervalLabel = (interval: StripeInterval | null, count: number | null, locale: Locale) => {
  if (!interval) return null;

  const labels = intervalLabels[locale]?.[interval];
  if (!labels) return null;

  const safeCount = Math.max(count ?? 1, 1);
  const label = safeCount > 1 ? labels.plural : labels.singular;

  return safeCount > 1 ? `${safeCount} ${label}` : label;
};

const buildDefaultValues = (copy: RacePlannerTranslations): FormValues => ({
  raceDistanceKm: 50,
  elevationGain: 2200,
  fatigueLevel: 0.5,
  paceType: "pace",
  paceMinutes: 6,
  paceSeconds: 30,
  speedKph: 9.2,
  targetIntakePerHour: 70,
  waterBagLiters: 1.5,
  waterIntakePerHour: 500,
  sodiumIntakePerHour: 600,
  startSupplies: [],
  aidStations: [
    { name: formatAidStationName(copy.defaults.aidStationName, 1), distanceKm: 10, waterRefill: true, solidRefill: true, assistanceAllowed: true },
    { name: formatAidStationName(copy.defaults.aidStationName, 2), distanceKm: 20, waterRefill: true, solidRefill: true, assistanceAllowed: true },
    { name: formatAidStationName(copy.defaults.aidStationName, 3), distanceKm: 30, waterRefill: true, solidRefill: true, assistanceAllowed: true },
    { name: formatAidStationName(copy.defaults.aidStationName, 4), distanceKm: 40, waterRefill: true, solidRefill: true, assistanceAllowed: true },
    { name: copy.defaults.finalBottles, distanceKm: 45, waterRefill: true, solidRefill: true, assistanceAllowed: true },
  ],
  finishPlan: {},
});

/** Visitor plan preview kept in this browser across sign-up (adopted by the plan created afterwards). */
const GUEST_PLAN_DRAFT_KEY = "runner.guestPlanDraft";

const buildPacingDefaultsFromFlatPace = (comfortableFlatPaceMinPerKm: number) => {
  const totalSeconds = Math.round(comfortableFlatPaceMinPerKm * 60);
  const paceMinutes = Math.floor(totalSeconds / 60);
  const paceSeconds = totalSeconds % 60;

  return {
    paceType: "pace" as const,
    paceMinutes,
    paceSeconds,
    speedKph: Number((60 / comfortableFlatPaceMinPerKm).toFixed(1)),
  };
};

const isUsingPlannerDefaultPacing = (values: FormValues, defaults: FormValues) =>
  values.paceType === defaults.paceType &&
  values.paceMinutes === defaults.paceMinutes &&
  values.paceSeconds === defaults.paceSeconds &&
  values.speedKph === defaults.speedKph;

const createSegmentPlanSchema = (validation: RacePlannerTranslations["validation"]) =>
  z.object({
    segmentMinutesOverride: z.coerce.number().nonnegative({ message: validation.nonNegative }).optional(),
    paceAdjustmentMinutesPerKm: z.coerce.number().optional(),
    pauseMinutes: z.coerce.number().nonnegative({ message: validation.nonNegative }).optional(),
    gelsPlanned: z.coerce.number().nonnegative({ message: validation.nonNegative }).optional(),
    pickupGels: z.coerce.number().nonnegative({ message: validation.nonNegative }).optional(),
    supplies: z
      .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().positive({ message: validation.nonNegative }),
        source: z.enum(["runner", "organizer"]).optional(),
      })
    )
    .optional(),
  });

const createSectionSegmentSchema = (validation: RacePlannerTranslations["validation"]) =>
  createSegmentPlanSchema(validation).extend({
    segmentKm: z.coerce.number().nonnegative({ message: validation.nonNegative }),
    label: z.string().optional(),
  });

const createAidStationSchema = (validation: RacePlannerTranslations["validation"]) =>
  createSegmentPlanSchema(validation).extend({
    name: z.string().min(1, validation.required),
    distanceKm: z.coerce.number().nonnegative({ message: validation.nonNegative }),
    sourceAidStationId: z.string().optional(),
    waterRefill: z.coerce.boolean().optional().default(true),
    solidRefill: z.coerce.boolean().optional().default(true),
    assistanceAllowed: z.coerce.boolean().optional().default(true),
  });

const createFormSchema = (copy: RacePlannerTranslations) =>
  z
    .object({
      raceDistanceKm: z.coerce.number().positive(copy.validation.raceDistance),
      elevationGain: z.coerce.number().nonnegative({ message: copy.validation.nonNegative }),
      fatigueLevel: z.coerce.number().min(0, { message: copy.validation.nonNegative }).max(1),
      paceType: z.enum(["pace", "speed"]),
      paceMinutes: z.coerce.number().nonnegative({ message: copy.validation.nonNegative }),
      paceSeconds: z.coerce
        .number()
        .min(0, { message: copy.validation.paceSecondsRange })
        .max(59, { message: copy.validation.paceSecondsRange }),
      speedKph: z.coerce.number().positive(copy.validation.speedPositive),
      targetIntakePerHour: z.coerce.number().positive(copy.validation.targetIntake),
      waterIntakePerHour: z.coerce.number().nonnegative({ message: copy.validation.nonNegative }),
      sodiumIntakePerHour: z.coerce.number().nonnegative({ message: copy.validation.nonNegative }),
      waterBagLiters: z.coerce.number().nonnegative({ message: copy.validation.nonNegative }),
      startSupplies: createSegmentPlanSchema(copy.validation).shape.supplies.optional(),
      aidStations: z.array(createAidStationSchema(copy.validation)).min(1, copy.validation.aidStationMin),
      finishPlan: createSegmentPlanSchema(copy.validation).optional(),
      segments: z.record(z.array(createSectionSegmentSchema(copy.validation))).optional(),
      sectionSegments: z.record(z.array(createSectionSegmentSchema(copy.validation))).optional(),
      organizerAidStationProducts: z
        .record(z.array(z.custom<OrganizerAidStationProductSuggestion>()))
        .optional(),
      powderDoses: z.record(z.number().positive()).optional(),
    })
    .superRefine((values, ctx) => {
      if (values.paceType === "pace" && values.paceMinutes === 0 && values.paceSeconds === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: copy.validation.paceZero,
          path: ["paceMinutes"],
        });
      }
      if (values.paceType === "speed" && values.speedKph <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: copy.validation.speedPositive,
          path: ["speedKph"],
        });
      }
    });

type PlannerStorageValues = Partial<FormValues> & { startSupplies?: StationSupply[] };

type PlannerToast = {
  id: number;
  message: string;
  actionLabel?: string;
  durationMs?: number;
  onAction?: () => void;
};

const sanitizeRacePlannerStorage = (
  payload?: {
    values?: Partial<FormValues>;
    elevationProfile?: ElevationPoint[];
    updatedAt?: string;
    planName?: string;
  } | null
): { values: Partial<FormValues>; elevationProfile: ElevationPoint[]; updatedAt: string; planName?: string } | null => {
  if (!payload) return null;

  const sanitizedValues = sanitizePlannerValues(payload.values);
  const sanitizedElevationProfile = sanitizeElevationProfile(payload.elevationProfile);

  if (!sanitizedValues) return null;

  return {
    values: sanitizedValues,
    elevationProfile: sanitizedElevationProfile,
    updatedAt: typeof payload.updatedAt === "string" ? payload.updatedAt : "",
    planName: typeof payload.planName === "string" ? payload.planName : undefined,
  };
};

const buildPlannerValuesFromStorage = (defaultValues: FormValues, storedValues: Partial<FormValues>): FormValues => {
  const sanitizedAidStations = sanitizeAidStations(storedValues.aidStations) ?? [];
  const aidStations =
    sanitizedAidStations.length > 0 ? dedupeAidStations(sanitizedAidStations) : defaultValues.aidStations;
  const startSupplies = sanitizeSegmentPlan({ supplies: storedValues.startSupplies }).supplies ?? [];

  return {
    ...defaultValues,
    ...storedValues,
    aidStations,
    startSupplies,
    finishPlan: storedValues.finishPlan ?? defaultValues.finishPlan,
  };
};

const buildAidStationProductKey = (name: string, distanceKm: number) =>
  `${name.trim().toLowerCase()}|${Number(distanceKm.toFixed(2))}`;

const buildSourceAidStationProductKey = (sourceAidStationId: string) => `source:${sourceAidStationId}`;

const getOrganizerSuggestionsForAidStation = (
  organizerProducts: Record<string, OrganizerAidStationProductSuggestion[]>,
  station: { name: string; distanceKm: number; sourceAidStationId?: string }
) => {
  if (station.sourceAidStationId) {
    const sourceSuggestions = organizerProducts[buildSourceAidStationProductKey(station.sourceAidStationId)];
    if (sourceSuggestions?.length) return sourceSuggestions;
  }

  return organizerProducts[buildAidStationProductKey(station.name, station.distanceKm)] ?? [];
};

export function RacePlannerPageContent({ enableMobileNav = true }: { enableMobileNav?: boolean }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const racePlannerCopy = t.racePlanner;
  const premiumCopy = racePlannerCopy.account.premium;

  const formSchema = useMemo(() => createFormSchema(racePlannerCopy), [racePlannerCopy]);
  const defaultValues = useMemo(() => buildDefaultValues(racePlannerCopy), [racePlannerCopy]);
  const resolver = useMemo(() => zodResolver(formSchema), [formSchema]);

  const form = useForm<FormValues>({
    resolver,
    defaultValues,
    mode: "onChange",
  });
  const { register } = form;
  const searchParams = useSearchParams();
  const printLayout = searchParams?.get("printLayout");
  const usePrintLayoutV2 = printLayout !== "classic";
  const queryPlanIdRef = useRef<string | null>(null);
  const queryCatalogRaceIdRef = useRef<string | null>(null);
  const initializedQueryRef = useRef(false);
  const hasStoredPlannerDraftRef = useRef(false);
  const restoredDraftKeysRef = useRef<Set<string>>(new Set());
  const deleteUndoTimersRef = useRef<Map<string, number>>(new Map());
  const toastIdRef = useRef(0);
  const [plannerToast, setPlannerToast] = useState<PlannerToast | null>(null);
  const [pendingDeletePlanIds, setPendingDeletePlanIds] = useState<Set<string>>(new Set());

  const sectionIds = {
    timeline: "race-timeline",
    courseProfile: "course-profile",
    pacing: "pacing-section",
    intake: "intake-section",
  } as const;

  const { fields, append, replace } = useFieldArray({ control: form.control, name: "aidStations" });
  const watchedValues = useWatch({ control: form.control, defaultValue: defaultValues });
  const startSupplies = form.watch("startSupplies") ?? [];
  const organizerAidStationProducts = useMemo<Record<string, OrganizerAidStationProductSuggestion[]>>(() => {
    const rawSuggestions = watchedValues.organizerAidStationProducts;
    if (!rawSuggestions) return {};

    return Object.entries(rawSuggestions).reduce<Record<string, OrganizerAidStationProductSuggestion[]>>(
      (acc, [key, suggestions]) => {
        if (!Array.isArray(suggestions)) return acc;
        const validSuggestions = suggestions.filter(
          (suggestion): suggestion is OrganizerAidStationProductSuggestion =>
            Boolean(
              suggestion?.aidStationKey &&
                suggestion.aidStationName &&
                typeof suggestion.distanceKm === "number" &&
                typeof suggestion.orderIndex === "number" &&
                suggestion.product?.id &&
                suggestion.product.slug
            )
        );
        if (validSuggestions.length > 0) acc[key] = validSuggestions;
        return acc;
      },
      {}
    );
  }, [watchedValues.organizerAidStationProducts]);
  const paceTypeValue = form.watch("paceType") ?? defaultValues.paceType;
  const paceMinutesValue = form.watch("paceMinutes") ?? defaultValues.paceMinutes;
  const paceSecondsValue = form.watch("paceSeconds") ?? defaultValues.paceSeconds;
  const speedKphValue = form.watch("speedKph") ?? defaultValues.speedKph;
  const fatigueLevelValue = form.watch("fatigueLevel") ?? defaultValues.fatigueLevel;
  const baseIntakeTargets = useMemo(
    () => ({
      carbsPerHour: watchedValues.targetIntakePerHour ?? defaultValues.targetIntakePerHour,
      waterMlPerHour: watchedValues.waterIntakePerHour ?? defaultValues.waterIntakePerHour,
      sodiumMgPerHour: watchedValues.sodiumIntakePerHour ?? defaultValues.sodiumIntakePerHour,
    }),
    [
      defaultValues.sodiumIntakePerHour,
      defaultValues.targetIntakePerHour,
      defaultValues.waterIntakePerHour,
      watchedValues.sodiumIntakePerHour,
      watchedValues.targetIntakePerHour,
      watchedValues.waterIntakePerHour,
    ]
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [elevationProfile, setElevationProfile] = useState<ElevationPoint[]>([]);
  const { isLoading, entitlements } = useVerifiedSession();
  const { selectedProducts, replaceSelection, toggleProduct } = useProductSelection();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [stripePrice, setStripePrice] = useState<z.infer<typeof stripePriceResponseSchema>["price"] | null>(null);
  const {
    state: {
      importError,
      mobileView,
      isSettingsCollapsed,
      isRaceCatalogOpen,
      catalogSubmissionId,
      upgradeStatus,
      upgradeError,
      upgradeDialogOpen,
      upgradeReason,
    },
    actions: {
      setImportError,
      setMobileView,
      setIsSettingsCollapsed,
      setIsRaceCatalogOpen,
      setCatalogSubmissionId,
      setUpgradeStatus,
      setUpgradeError,
      setUpgradeDialogOpen,
      setUpgradeReason,
    },
  } = usePlannerState();
  const [openSetupStep, setOpenSetupStep] = useState<PlannerSetupStepId | null>("course");
  const [pendingCatalogRaceId, setPendingCatalogRaceId] = useState<string | null>(null);
  const [pendingCatalogRace, setPendingCatalogRace] = useState<CatalogRaceSummary | null>(null);
  const [hasImportedCourse, setHasImportedCourse] = useState(false);

  useEffect(() => {
    if (!upgradeDialogOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setUpgradeDialogOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [setUpgradeDialogOpen, upgradeDialogOpen]);

  useEffect(() => {
    if (initializedQueryRef.current) return;

    const planIdParam = searchParams?.get("planId");
    const catalogRaceIdParam = searchParams?.get("catalogRaceId") ?? window.sessionStorage.getItem("runner.pendingCatalogRaceId");

    if (planIdParam) {
      queryPlanIdRef.current = planIdParam;
    }

    if (catalogRaceIdParam) {
      queryCatalogRaceIdRef.current = catalogRaceIdParam;
      setPendingCatalogRaceId(catalogRaceIdParam);
      window.sessionStorage.setItem("runner.pendingCatalogRaceId", catalogRaceIdParam);
      rememberRunnerReturnPath(`/race-planner?catalogRaceId=${encodeURIComponent(catalogRaceIdParam)}`);
    }

    initializedQueryRef.current = true;
  }, [searchParams]);

  useEffect(() => {
    if (!pendingCatalogRaceId) {
      setPendingCatalogRace(null);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/race-catalog/${encodeURIComponent(pendingCatalogRaceId)}/summary`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Course unavailable");
        return response.json() as Promise<{ race: CatalogRaceSummary }>;
      })
      .then(({ race }) => setPendingCatalogRace(race))
      .catch(() => {
        if (!controller.signal.aborted) setPendingCatalogRace(null);
      });
    return () => controller.abort();
  }, [pendingCatalogRaceId]);

  // Keep the plan tab active throughout the tutorial.
  // Step 5 targets the site header sign-in button which is always visible.
  /* Tutorial removed: the runner now enters through the course context directly. */

  // Which element ID to spotlight per tutorial step (null = no specific target)
  const parsedValues = useMemo(() => formSchema.safeParse(watchedValues), [formSchema, watchedValues]);

  const {
    session,
    planName,
    setPlanName,
    savedPlans,
    races,
    activePlanId,
    accountMessage,
    accountError,
    authStatus,
    planStatus,
    deletingPlanId,
    fuelProducts,
    localProductIds,
    fuelLoadStatus,
    planLimitReached,
    canSavePlan,
    hasUnsavedChanges,
    requestPremiumUpgrade,
    handleSavePlan,
    handleLoadPlan,
    handleDeletePlan,
    handleRenamePlan,
    handleRefreshPlans,
    handleUseCatalogRace,
    loadCatalogRaceLocally,
    handleCreateRace,
    handleDeleteRace,
  } = useRacePlan({
    racePlannerCopy,
    premiumCopy,
    defaultValues,
    form,
    parsedValues,
    elevationProfile,
    setElevationProfile,
    setIsRaceCatalogOpen,
    setCatalogSubmissionId,
    entitlements,
    setUpgradeDialogOpen,
    setUpgradeError,
    setUpgradeReason,
    onSessionCleared: () => {
      setUpgradeError(null);
    },
  });
  const activePlan = savedPlans.find((plan) => plan.id === activePlanId) ?? null;
  const activePlanIdForProfileRef = useRef(activePlanId);
  activePlanIdForProfileRef.current = activePlanId;
  const isAdmin = session?.role === "admin" || session?.roles?.includes("admin");
  const isAuthed = Boolean(session?.accessToken);
  const [runnerEnabled, setRunnerEnabled] = useState<boolean | null>(null);
  const [runnerProfileState, setRunnerProfileState] = useState<{
    userId: string;
    status: "loading" | "loaded" | "error";
    profile: UserProfile | null;
  } | null>(null);
  const [runnerAccess, setRunnerAccess] = useState<{ planId: string; userId: string; access: RunnerPlanAccess } | null>(null);
  const runnerProfileLoaded = Boolean(
    runnerProfileState && runnerProfileState.userId === session?.id && runnerProfileState.status !== "loading",
  );
  const runnerProfileReady = Boolean(
    runnerProfileState && runnerProfileState.userId === session?.id && isUserProfileReady(runnerProfileState.profile),
  );
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/runner/config", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("Configuration unavailable"); return response.json(); })
      .then((data) => setRunnerEnabled(data.enabled === true))
      .catch(() => { if (!controller.signal.aborted) setRunnerEnabled(null); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!session?.accessToken || !session.id || !activePlanId) return;
    const controller = new AbortController();
    const load = () => fetch(`/api/plans/${activePlanId}/access`, {
      signal: controller.signal, cache: "no-store", headers: { Authorization: `Bearer ${session.accessToken}` },
    }).then(async (response) => { if (!response.ok) throw new Error("Access unavailable"); return response.json(); })
      .then((data) => setRunnerAccess({ planId: activePlanId, userId: session.id!, access: data.access }))
      .catch(() => { /* Failed access requests keep the editor closed. */ });
    void load();
    window.addEventListener("focus", load);
    window.addEventListener("runner-access-updated", load);
    return () => { controller.abort(); window.removeEventListener("focus", load); window.removeEventListener("runner-access-updated", load); };
  }, [activePlanId, session?.accessToken, session?.id]);
  const currentRunnerAccess = runnerAccess?.planId === activePlanId && runnerAccess?.userId === session?.id ? runnerAccess.access : null;
  const runnerCanEdit = runnerEnabled === false || currentRunnerAccess?.canEdit === true;
  const runnerCanViewDetails = runnerEnabled === false || currentRunnerAccess?.canViewDetails === true;

  // Free plan preview (2026-11-23): a visitor opens the plan of a catalog race from the quick estimate and a
  // free account opens its saved plan; both prepare the departure and the first aid station, the rest of the
  // timeline is locked behind the account (visitor) or the course unlock (free account).
  const [visitorPlanOpen, setVisitorPlanOpen] = useState(false);
  /**
   * New plan, result first (2026-11-30): a plan created from the catalog, a course imported into a new plan and
   * the visitor preview open with the setup steps folded, then get products for their pace once the segments, the
   * product list and the runner's favourites are ready. Keyed to the plan it was asked for (`null` = local plan).
   */
  const [pendingNewPlanFill, setPendingNewPlanFill] = useState<{ planId: string | null } | null>(null);
  const openNewPlanResultFirst = useCallback((planId: string | null) => {
    setOpenSetupStep(null);
    setPendingNewPlanFill({ planId });
  }, []);
  /** Plan created after a visitor chose « Débloquer »: sent to its course offer once its access is known. */
  const [pendingUnlockPlanId, setPendingUnlockPlanId] = useState<string | null>(null);
  const [isOpeningVisitorPlan, setIsOpeningVisitorPlan] = useState(false);
  const courseOfferPrice = useRunnerPrice("course", locale);
  const annualOfferPrice = useRunnerPrice("annual", locale);
  const isVisitor = runnerEnabled === true && (!session || session.isAnonymous === true);
  const isFreeSample = runnerEnabled === true && Boolean(session) && session?.isAnonymous !== true && Boolean(activePlanId) && !runnerCanViewDetails;
  const sampleAudience: "visitor" | "free" | null = isVisitor && visitorPlanOpen ? "visitor" : isFreeSample ? "free" : null;

  const handleOpenVisitorPlan = useCallback(async (flatPaceMinPerKm: number) => {
    if (!pendingCatalogRaceId) return;
    setIsOpeningVisitorPlan(true);
    const loaded = await loadCatalogRaceLocally(pendingCatalogRaceId, {
      elevationGainM: pendingCatalogRace?.elevationGainM ?? null,
    });
    setIsOpeningVisitorPlan(false);
    if (!loaded) return;
    const pacing = buildPacingDefaultsFromFlatPace(flatPaceMinPerKm);
    form.setValue("paceType", pacing.paceType);
    form.setValue("paceMinutes", pacing.paceMinutes);
    form.setValue("paceSeconds", pacing.paceSeconds);
    form.setValue("speedKph", pacing.speedKph);
    // Result first: the setup steps start folded and the plan is pre-filled with products once segments exist.
    openNewPlanResultFirst(null);
    setVisitorPlanOpen(true);
    trackGoogleAnalyticsEvent("visitor plan opened", { event_category: "plan", race_id: pendingCatalogRaceId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [form, loadCatalogRaceLocally, openNewPlanResultFirst, pendingCatalogRace?.elevationGainM, pendingCatalogRaceId]);

  /** Account plan creation from the catalog; the new plan opens result first. */
  const createPlanFromCatalog = useCallback(async (raceId: string) => {
    const createdPlanId = await handleUseCatalogRace(raceId);
    if (createdPlanId) openNewPlanResultFirst(createdPlanId);
  }, [handleUseCatalogRace, openNewPlanResultFirst]);

  /** Catalog pick: a visitor goes to the account-free estimate of that race, an account creates its plan. */
  const handlePickCatalogRace = useCallback((raceId: string) => {
    if (!isVisitor) {
      void createPlanFromCatalog(raceId);
      return;
    }
    const returnPath = `/race-planner?catalogRaceId=${encodeURIComponent(raceId)}`;
    setVisitorPlanOpen(false);
    setPendingCatalogRaceId(raceId);
    setIsRaceCatalogOpen(false);
    try {
      window.sessionStorage.setItem("runner.pendingCatalogRaceId", raceId);
    } catch {
      // Session storage only keeps the race across reloads.
    }
    rememberRunnerReturnPath(returnPath);
    router.replace(returnPath as Route, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [createPlanFromCatalog, isVisitor, router, setIsRaceCatalogOpen]);

  /**
   * Visitor next step: keep the preview in this browser, then create the account (the plan is created after).
   * `unlock` (primary CTA) also records the intent so that, once the plan exists and is still locked, the
   * runner lands on the course offer of that plan; `save` (secondary) keeps the free preview only.
   */
  const handleVisitorContinue = useCallback((intent: "unlock" | "save") => {
    if (!pendingCatalogRaceId) return;
    const values = sanitizePlannerValues(form.getValues());
    try {
      window.localStorage.setItem(
        GUEST_PLAN_DRAFT_KEY,
        JSON.stringify({
          catalogRaceId: pendingCatalogRaceId,
          values,
          elevationProfile: sanitizeElevationProfile(elevationProfile),
          planName: planName.trim() || undefined,
          intent,
          savedAt: new Date().toISOString(),
        }),
      );
    } catch {
      // Without storage the account still saves the race and the pace.
    }
    trackGoogleAnalyticsEvent(intent === "unlock" ? "visitor plan unlock" : "visitor plan save", {
      event_category: "plan",
      race_id: pendingCatalogRaceId,
    });
    const returnPath = `/race-planner?catalogRaceId=${encodeURIComponent(pendingCatalogRaceId)}`;
    const signUpHref = buildAuthHref("/sign-up", returnPath);
    router.push((intent === "unlock" ? `${signUpHref}&intent=unlock` : signUpHref) as Route);
  }, [elevationProfile, form, pendingCatalogRaceId, planName, router]);
  const handleVisitorUnlock = useCallback(() => handleVisitorContinue("unlock"), [handleVisitorContinue]);
  const handleVisitorSave = useCallback(() => handleVisitorContinue("save"), [handleVisitorContinue]);

  const handleSampleLockedAction = useCallback(() => {
    trackGoogleAnalyticsEvent("plan sample locked action", { event_category: "plan", audience: sampleAudience ?? "none" });
    focusPlanSampleCta();
  }, [sampleAudience]);

  useEffect(() => {
    if (!queryPlanIdRef.current) return;

    const matchedPlan = savedPlans.find((plan) => plan.id === queryPlanIdRef.current);

    if (matchedPlan) {
      handleLoadPlan(matchedPlan);
      queryPlanIdRef.current = null;
    }
  }, [handleLoadPlan, savedPlans]);

  useEffect(() => {
    if (!activePlanId || !initializedQueryRef.current) return;
    const params = new URLSearchParams(searchParams?.toString());
    if (params.get("planId") === activePlanId && !params.has("catalogRaceId")) return;
    params.set("planId", activePlanId);
    params.delete("catalogRaceId");
    router.replace(`/race-planner?${params.toString()}`, { scroll: false });
  }, [activePlanId, router, searchParams]);

  useEffect(() => {
    if (!queryCatalogRaceIdRef.current) return;
    if (authStatus === "checking") return;
    if (runnerEnabled === null || (runnerEnabled && (!session || session.isAnonymous || !runnerProfileReady))) return;

    const raceId = queryCatalogRaceIdRef.current;
    queryCatalogRaceIdRef.current = null; // consommer une seule fois
    window.sessionStorage.removeItem("runner.pendingCatalogRaceId");

    // Strip ?catalogRaceId from the URL immediately so a page refresh or
    // browser back/forward navigation doesn't remount the component with the
    // param still present and trigger a second plan creation.
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("catalogRaceId");
      window.history.replaceState(null, "", url.pathname + (url.search || ""));
    }

    void createPlanFromCatalog(raceId);
  }, [authStatus, createPlanFromCatalog, runnerEnabled, runnerProfileReady, session]);

  const showPlannerToast = useCallback((toast: Omit<PlannerToast, "id">) => {
    toastIdRef.current += 1;
    setPlannerToast({ id: toastIdRef.current, ...toast });
  }, []);

  const removePendingPlanDelete = useCallback((planId: string) => {
    setPendingDeletePlanIds((previous) => {
      if (!previous.has(planId)) return previous;
      const next = new Set(previous);
      next.delete(planId);
      return next;
    });
  }, []);

  const cancelPendingPlanDelete = useCallback(
    (planId: string) => {
      const timeout = deleteUndoTimersRef.current.get(planId);
      if (timeout) {
        window.clearTimeout(timeout);
        deleteUndoTimersRef.current.delete(planId);
      }
      removePendingPlanDelete(planId);
    },
    [removePendingPlanDelete]
  );

  const visibleSavedPlans = useMemo(
    () => savedPlans.filter((plan) => !pendingDeletePlanIds.has(plan.id)),
    [pendingDeletePlanIds, savedPlans]
  );

  const handleDeletePlanWithUndo = useCallback(
    (planId: string) => {
      const plan = savedPlans.find((savedPlan) => savedPlan.id === planId);
      if (!plan) {
        void handleDeletePlan(planId);
        return;
      }

      setPendingDeletePlanIds((previous) => {
        const next = new Set(previous);
        next.add(planId);
        return next;
      });

      const timeout = window.setTimeout(() => {
        deleteUndoTimersRef.current.delete(planId);
        void handleDeletePlan(planId).finally(() => removePendingPlanDelete(planId));
      }, 5000);
      deleteUndoTimersRef.current.set(planId, timeout);

      showPlannerToast({
        message: racePlannerCopy.account.messages.deletedPlan,
        actionLabel: racePlannerCopy.page.undo,
        durationMs: 5000,
        onAction: () => cancelPendingPlanDelete(planId),
      });
    },
    [
      cancelPendingPlanDelete,
      handleDeletePlan,
      racePlannerCopy.account.messages.deletedPlan,
      racePlannerCopy.page.undo,
      removePendingPlanDelete,
      savedPlans,
      showPlannerToast,
    ]
  );

  useEffect(() => {
    return () => {
      deleteUndoTimersRef.current.forEach((timeout) => window.clearTimeout(timeout));
      deleteUndoTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!plannerToast?.durationMs) return;

    const timeout = window.setTimeout(() => {
      setPlannerToast((current) => (current?.id === plannerToast.id ? null : current));
    }, plannerToast.durationMs);

    return () => window.clearTimeout(timeout);
  }, [plannerToast]);

  // After sign-up, the plan created for the race the visitor prepared adopts the preview kept in this
  // browser as its local draft (restored just below). A free account keeps it locally until the unlock.
  useEffect(() => {
    if (!activePlanId || !activePlan?.catalogRaceId) return;
    let stored: { catalogRaceId?: string; values?: unknown; elevationProfile?: unknown; planName?: string; intent?: string } | null = null;
    try {
      stored = JSON.parse(window.localStorage.getItem(GUEST_PLAN_DRAFT_KEY) ?? "null");
    } catch {
      stored = null;
    }
    if (!stored || stored.catalogRaceId !== activePlan.catalogRaceId) return;
    window.localStorage.removeItem(GUEST_PLAN_DRAFT_KEY);
    if (stored.intent === "unlock") setPendingUnlockPlanId(activePlanId);
    const values = sanitizePlannerValues(stored.values as PlannerStorageValues);
    if (!values) return;
    const planUpdatedAt = Date.parse(activePlan.updatedAt ?? "");
    writeRacePlannerDraft<PlannerStorageValues, ElevationPoint[]>(activePlanId, {
      version: 1,
      values,
      elevationProfile: sanitizeElevationProfile(stored.elevationProfile as ElevationPoint[]),
      // Newer than the plan row so the restore below wins, even with a small client/server clock skew.
      updatedAt: new Date(Math.max(Date.now(), Number.isFinite(planUpdatedAt) ? planUpdatedAt + 1_000 : 0)).toISOString(),
      planName: stored.planName,
    });
  }, [activePlan, activePlanId]);

  // « Débloquer mon plan complet » from the visitor preview: once the new plan's access is known, a plan that is
  // still locked goes straight to its course offer (an annual subscriber already sees the full plan).
  useEffect(() => {
    if (!pendingUnlockPlanId || pendingUnlockPlanId !== activePlanId || !currentRunnerAccess) return;
    setPendingUnlockPlanId(null);
    if (currentRunnerAccess.canViewDetails) return;
    trackGoogleAnalyticsEvent("visitor unlock redirected", { event_category: "plan", plan_id: pendingUnlockPlanId });
    router.push(`/premium?planId=${encodeURIComponent(pendingUnlockPlanId)}` as Route);
  }, [activePlanId, currentRunnerAccess, pendingUnlockPlanId, router]);

  useEffect(() => {
    if (queryPlanIdRef.current) return;

    const draftKey = getRacePlannerDraftKey(activePlanId);
    if (restoredDraftKeysRef.current.has(draftKey)) return;

    const storedPlanner = readRacePlannerDraft<PlannerStorageValues, ElevationPoint[]>(activePlanId);
    const sanitized = sanitizeRacePlannerStorage(storedPlanner);

    if (!sanitized) {
      hasStoredPlannerDraftRef.current = false;
      if (storedPlanner) {
        clearRacePlannerDraft(activePlanId);
      }
      return;
    }

    const draftUpdatedAt = Date.parse(sanitized.updatedAt);
    const savedUpdatedAt = activePlan?.updatedAt ? Date.parse(activePlan.updatedAt) : 0;
    const isDraftNewer =
      Number.isFinite(draftUpdatedAt) && (!activePlan || !Number.isFinite(savedUpdatedAt) || draftUpdatedAt > savedUpdatedAt);

    if (!isDraftNewer) {
      hasStoredPlannerDraftRef.current = false;
      return;
    }

    hasStoredPlannerDraftRef.current = true;
    restoredDraftKeysRef.current.add(draftKey);

    const previousValues = form.getValues();
    const previousElevationProfile = elevationProfile;
    const previousPlanName = planName;
    const mergedValues = buildPlannerValuesFromStorage(defaultValues, sanitized.values);

    form.reset(mergedValues, { keepDefaultValues: true });
    setElevationProfile(sanitized.elevationProfile);
    if (sanitized.planName) {
      setPlanName(sanitized.planName);
    }

    showPlannerToast({
      message: racePlannerCopy.page.draftRestored,
      actionLabel: racePlannerCopy.page.undo,
      // Same lifetime as the other undo toasts: never left over the header menus.
      durationMs: 8_000,
      onAction: () => {
        form.reset(previousValues, { keepDefaultValues: true });
        setElevationProfile(previousElevationProfile);
        setPlanName(previousPlanName);
        // Undo discards the draft. The key stays marked as handled: removing it (as before) re-ran this
        // effect, which restored the still-stored draft and showed the toast again, so « Annuler » did nothing.
        hasStoredPlannerDraftRef.current = false;
        clearRacePlannerDraft(activePlanId);
      },
    });
  }, [
    activePlan,
    activePlanId,
    defaultValues,
    elevationProfile,
    form,
    planName,
    racePlannerCopy.page.draftRestored,
    racePlannerCopy.page.undo,
    setElevationProfile,
    setPlanName,
    showPlannerToast,
  ]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const writeCurrentDraft = () => {
      const currentValues = form.getValues();
      const sanitizedValues = sanitizePlannerValues(currentValues);
      if (!sanitizedValues) return;

      writeRacePlannerDraft<PlannerStorageValues, ElevationPoint[]>(activePlanId, {
        version: 1,
        values: sanitizedValues,
        elevationProfile: sanitizeElevationProfile(elevationProfile),
        updatedAt: new Date().toISOString(),
        planName: planName.trim() || undefined,
      });
    };

    const interval = window.setInterval(writeCurrentDraft, 5_000);
    return () => window.clearInterval(interval);
  }, [activePlanId, elevationProfile, form, hasUnsavedChanges, planName]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsavedChanges]);

  const writePlannerSnapshot = useCallback(() => {
    const currentValues = form.getValues();
    const sanitizedValues = sanitizePlannerValues(currentValues);
    if (!sanitizedValues) return false;

    writeRacePlannerStorage<PlannerStorageValues, ElevationPoint[]>({
      version: 1,
      values: sanitizedValues,
      elevationProfile: sanitizeElevationProfile(elevationProfile),
      updatedAt: new Date().toISOString(),
      planName: planName.trim() || undefined,
    });
    return true;
  }, [elevationProfile, form, planName]);

  useEffect(() => {
    if (!session?.accessToken) {
      setProfileError(null);
      setRunnerProfileState(null);
      return;
    }

    const abortController = new AbortController();
    setProfileError(null);
    setRunnerProfileState({ userId: session.id ?? "", status: "loading", profile: null });

    const loadProfile = async () => {
      try {
        const data = await fetchUserProfile(session.accessToken, abortController.signal);
        if (abortController.signal.aborted) return;
        setRunnerProfileState({ userId: session.id ?? "", status: "loaded", profile: data });
        if (!activePlanIdForProfileRef.current && typeof data.waterBagLiters === "number") {
          form.setValue("waterBagLiters", data.waterBagLiters);
        }
        if (
          typeof data.comfortableFlatPaceMinPerKm === "number" &&
          Number.isFinite(data.comfortableFlatPaceMinPerKm) &&
          data.comfortableFlatPaceMinPerKm > 0 &&
          !activePlanIdForProfileRef.current &&
          !hasStoredPlannerDraftRef.current &&
          !queryPlanIdRef.current
        ) {
          const currentValues = form.getValues();
          if (isUsingPlannerDefaultPacing(currentValues, defaultValues)) {
            const profilePacing = buildPacingDefaultsFromFlatPace(data.comfortableFlatPaceMinPerKm);
            form.setValue("paceType", profilePacing.paceType);
            form.setValue("paceMinutes", profilePacing.paceMinutes);
            form.setValue("paceSeconds", profilePacing.paceSeconds);
            form.setValue("speedKph", profilePacing.speedKph);
          }
        }
        replaceSelection(data.favoriteProducts.map((product) => mapProductToSelection(product)));
      } catch (error) {
        if (abortController.signal.aborted) return;
        console.error("Unable to load profile", error);
        setRunnerProfileState({ userId: session.id ?? "", status: "error", profile: null });
        setProfileError(
          error instanceof Error ? error.message : racePlannerCopy.account.errors.fetchFailed
        );
      }
    };

    void loadProfile();

    return () => {
      abortController.abort();
    };
  }, [
    form,
    racePlannerCopy.account.errors.fetchFailed,
    replaceSelection,
    session?.accessToken,
    session?.id,
  ]);

  useEffect(() => {
    const abortController = new AbortController();

    const loadStripePrice = async () => {
      try {
        const response = await fetch("/api/stripe/price", {
          cache: "no-store",
          signal: abortController.signal,
        });

        const data = (await response.json().catch(() => null)) as unknown;

        if (!response.ok) {
          const message = (data as { message?: string } | null)?.message ?? "Unable to load subscription price.";
          throw new Error(message);
        }

        const parsed = stripePriceResponseSchema.safeParse(data);

        if (!parsed.success) {
          throw new Error("Invalid Stripe price response.");
        }

        if (!abortController.signal.aborted) {
          setStripePrice({
            ...parsed.data.price,
            intervalCount: parsed.data.price.intervalCount ?? null,
          });
        }
      } catch (error) {
        if (abortController.signal.aborted) return;
        console.error("Unable to load subscription price", error);
        setStripePrice(null);
      }
    };

    void loadStripePrice();

    return () => {
      abortController.abort();
    };
  }, []);


  const formattedPremiumPrice = useMemo(() => {
    if (!stripePrice) return null;

    try {
      const formatter = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
        style: "currency",
        currency: stripePrice.currency,
      });

      const intervalLabel = formatIntervalLabel(stripePrice.interval, stripePrice.intervalCount, locale);
      const amount = formatter.format(stripePrice.unitAmount / 100);

      return intervalLabel ? `${amount}/${intervalLabel}` : amount;
    } catch (error) {
      console.error("Unable to format premium price", error);
      return null;
    }
  }, [locale, stripePrice]);

  const premiumPriceDisplay = useMemo(
    () => formattedPremiumPrice ?? premiumCopy.premiumModal.priceValue,
    [formattedPremiumPrice, premiumCopy.premiumModal.priceValue]
  );
  const isGuestSession = session?.isAnonymous === true;
  /** The paywall leads with the one-off unlock of the open plan (9,99 €) when there is one, the annual offer second. */
  const canOfferCourseUnlock = runnerEnabled === true && Boolean(activePlanId) && Boolean(session?.accessToken) && !isGuestSession;
  const sanitizedWatchedAidStations = sanitizeAidStations(watchedValues?.aidStations);
  const sanitizedSectionSegments = useMemo(
    () =>
      parsedValues.success
        ? parsedValues.data.sectionSegments
        : sanitizeSectionSegments(watchedValues?.sectionSegments),
    [parsedValues, watchedValues?.sectionSegments]
  );

  const segments = useMemo(
    () =>
      parsedValues.success
        ? buildSegments(
            parsedValues.data,
            racePlannerCopy.defaults.start,
            racePlannerCopy.defaults.finish,
            elevationProfile
          )
        : [],
    [elevationProfile, parsedValues, racePlannerCopy.defaults.finish, racePlannerCopy.defaults.start]
  );
  // Race without GPX: the same even D+/D- as `buildSegments`, for the split of a section.
  const elevationSpread = useMemo(
    () =>
      parsedValues.success && elevationProfile.length === 0
        ? buildElevationSpread(parsedValues.data.raceDistanceKm, parsedValues.data.elevationGain)
        : undefined,
    [elevationProfile.length, parsedValues]
  );
  const baseMinutesPerKm = useMemo(
    () => (parsedValues.success ? minutesPerKm(parsedValues.data) : null),
    [parsedValues]
  );

  const raceTotals = useMemo(() => {
    if (!parsedValues.success) return null;

    return buildRaceTotals(segments);
  }, [parsedValues.success, segments]);

  const distanceForDuration =
    (parsedValues.success ? parsedValues.data.raceDistanceKm : watchedValues?.raceDistanceKm) ??
    defaultValues.raceDistanceKm;
  const projectedDurationMinutes =
    baseMinutesPerKm && Number.isFinite(distanceForDuration) && distanceForDuration > 0
      ? distanceForDuration * baseMinutesPerKm
      : null;
  const pacingOverviewDuration = raceTotals?.durationMinutes ?? projectedDurationMinutes ?? null;
  const isPremium = entitlements.isPremium;
  const [isRaceSelectorOpen, setIsRaceSelectorOpen] = useState(false);
  const allowExport = runnerEnabled ? runnerCanViewDetails : entitlements.allowExport || entitlements.isPremium;
  const allowAutoFill = runnerEnabled ? runnerCanEdit : entitlements.allowAutoFill || entitlements.isPremium;
  const printableRaceName = planName?.trim()
    ? planName.trim()
    : racePlannerCopy.sections.timeline.printViewV2.defaultRaceName;
  const exportDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date()),
    [locale]
  );

  const formatDistanceWithUnit = (value: number) =>
    `${(Number.isFinite(value) ? value : 0).toLocaleString(locale === "fr" ? "fr-FR" : "en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} ${racePlannerCopy.sections.timeline.distanceWithUnit}`;

  const formatFuelAmount = (value: number) =>
    racePlannerCopy.sections.timeline.fuelLabel.replace("{amount}", value.toFixed(0));

  const formatWaterAmount = (value: number) =>
    racePlannerCopy.sections.timeline.waterLabel.replace("{amount}", value.toFixed(0));

  const formatSodiumAmount = (value: number) =>
    racePlannerCopy.sections.timeline.sodiumLabel.replace("{amount}", value.toFixed(0));

  const formatPaceSummary = (minutes: number, seconds: number) => {
    const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
    const safeSeconds = Number.isFinite(seconds) ? Math.min(Math.max(Math.round(seconds), 0), 59) : 0;
    return `${safeMinutes}:${String(safeSeconds).padStart(2, "0")}/km`;
  };

  const powderDosesValue = form.watch("powderDoses");

  const undosedFuelProducts = useMemo(() => {
    const productsById = new Map<string, FuelProduct>();
    fuelProducts.forEach((product) => productsById.set(product.id, product));

    Object.values(organizerAidStationProducts)
      .flat()
      .forEach((suggestion) => {
        if (suggestion.product && !productsById.has(suggestion.product.id)) {
          productsById.set(suggestion.product.id, suggestion.product);
        }
      });

    selectedProducts.forEach((product) => {
      if (!productsById.has(product.id)) {
        productsById.set(product.id, {
          id: product.id,
          slug: product.slug,
          sku: product.sku ?? undefined,
          name: product.name,
          fuelType: defaultFuelType,
          productUrl: product.productUrl ?? undefined,
          caloriesKcal: product.caloriesKcal ?? 0,
          carbsGrams: product.carbsGrams,
          sodiumMg: product.sodiumMg ?? 0,
          proteinGrams: 0,
          fatGrams: 0,
          waterMl: 0,
        });
      }
    });

    return Array.from(productsById.values());
  }, [fuelProducts, organizerAidStationProducts, selectedProducts]);

  // Powders the runner may want to dose: those already in the plan supplies, then favorites.
  const powderDoseCandidateIds = useMemo(() => {
    const stationSupplyIds = (watchedValues.aidStations ?? []).flatMap((station) =>
      (station.supplies ?? []).map((supply) => supply.productId)
    );
    return [
      ...(watchedValues.startSupplies ?? []).map((supply) => supply.productId),
      ...stationSupplyIds,
      ...selectedProducts.map((product) => product.id),
    ].filter((id): id is string => typeof id === "string");
  }, [selectedProducts, watchedValues.aidStations, watchedValues.startSupplies]);

  // Every nutrition computation below reads the products at the plan's powder doses.
  const mergedFuelProducts = useMemo(
    () => applyFuelProductPowderDoses(undosedFuelProducts, powderDosesValue),
    [powderDosesValue, undosedFuelProducts]
  );

  const organizerProductIds = useMemo(() => {
    const ids = new Set<string>();
    Object.values(organizerAidStationProducts)
      .flat()
      .forEach((suggestion) => {
        if (suggestion.product?.id) ids.add(suggestion.product.id);
      });
    return ids;
  }, [organizerAidStationProducts]);

  // « Chronologie » view: the engine shared with the mobile app, re-timed onto the web sections so the
  // passage times match the aid-stations and pace views.
  const chronologySections = useMemo(() => {
    if (!parsedValues.success || segments.length === 0) return [];
    try {
      const sections = buildPlanChronology({
        values: parsedValues.data,
        elevationProfile,
        products: mergedFuelProducts,
        startName: racePlannerCopy.defaults.start,
        finishName: racePlannerCopy.defaults.finish,
      });
      return alignChronologyToSections(
        sections,
        segments.map((segment) => ({
          startMinute: Math.max(0, segment.etaMinutes - segment.segmentMinutes),
          durationMin: segment.segmentMinutes,
          fromName: segment.from,
          toName: segment.checkpoint,
          dPlus: segment.elevationGainM,
          dMinus: segment.elevationLossM,
        })),
      );
    } catch (error) {
      console.error("Unable to build the plan chronology", error);
      return [];
    }
  }, [elevationProfile, mergedFuelProducts, parsedValues, racePlannerCopy.defaults.finish, racePlannerCopy.defaults.start, segments]);
  const renderChronology = useCallback(
    ({ lockedFromIndex }: { lockedFromIndex?: number }) => (
      <ChronologyView
        sections={chronologySections}
        isElevationEstimated={elevationProfile.length === 0}
        locale={locale === "fr" ? "fr" : "en"}
        lockedFromIndex={lockedFromIndex}
      />
    ),
    [chronologySections, elevationProfile.length, locale],
  );

  const fuelProductEstimates = useMemo<FuelProductEstimate[]>(
    () => buildFuelProductEstimates(mergedFuelProducts, raceTotals),
    [mergedFuelProducts, raceTotals]
  );

  const scrollToSection = (sectionId: (typeof sectionIds)[keyof typeof sectionIds]) => {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ block: "start" });
    }
  };

  const focusSection = (sectionId: (typeof sectionIds)[keyof typeof sectionIds], view: "plan" | "settings") => {
    setMobileView(view);
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => scrollToSection(sectionId));
    } else {
      scrollToSection(sectionId);
    }
  };

  const handleUpgrade = useCallback(async (offer: "annual" | "course" = "annual") => {
    if (!session?.accessToken) {
      setUpgradeError(racePlannerCopy.account.errors.missingSession);
      return;
    }

    if (session?.isAnonymous) {
      setUpgradeDialogOpen(false);
      router.push("/sign-up");
      return;
    }

    setUpgradeStatus("opening");
    setUpgradeError(null);

    // The course offer needs the plan it unlocks; without one, the modal can only sell the annual offer.
    const checkoutOffer = offer === "course" && activePlanId ? "course" : "annual";

    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(checkoutOffer === "course" ? { offer: "course", planId: activePlanId } : { offer: "annual" }),
      });

      const data = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;

      if (!response.ok || !data?.url) {
        throw new Error(data?.message ?? premiumCopy.checkoutError);
      }

      const sourceRace = readFunnelSourceRace();
      trackRunnerCheckoutStarted({ offer: checkoutOffer, placement: "planner_modal", sourceRace });
      rememberPendingCheckout({ offer: checkoutOffer, sourceRace, planId: checkoutOffer === "course" ? activePlanId : null });
      const popup = window.open(data.url, "_blank", "noopener,noreferrer");
      if (!popup) {
        setUpgradeError(premiumCopy.premiumModal.popupBlocked);
        return;
      }

      popup.opener = null;
      popup.focus();
      setUpgradeDialogOpen(false);
    } catch (error) {
      console.error("Unable to open checkout", error);
      setUpgradeError(error instanceof Error ? error.message : premiumCopy.checkoutError);
    } finally {
      setUpgradeStatus("idle");
    }
  }, [
    activePlanId,
    premiumCopy.checkoutError,
    premiumCopy.premiumModal.popupBlocked,
    racePlannerCopy.account.errors.missingSession,
    router,
    session?.accessToken,
    session?.isAnonymous,
    setUpgradeError,
    setUpgradeDialogOpen,
    setUpgradeStatus,
  ]);

  const handlePremiumFeature = useCallback(
    (reason: "autoFill" | "print") => {
      const message = reason === "autoFill" ? premiumCopy.autoFillLocked : premiumCopy.printLocked;
      requestPremiumUpgrade(message, reason);
    },
    [premiumCopy.autoFillLocked, premiumCopy.printLocked, requestPremiumUpgrade]
  );


  const handleMobileImport = () => {
    setOpenSetupStep("course");
    window.setTimeout(() => {
      focusSection(sectionIds.courseProfile, "plan");
      const input = fileInputRef.current;
      if (!input) return;

      if (typeof input.showPicker === "function") {
        input.showPicker();
      } else {
        input.click();
      }
    }, 0);
  };

  const mobileNavActions = [
    {
      key: "import",
      label: racePlannerCopy.mobileNav.importGpx,
      onClick: handleMobileImport,
    },
    {
      key: "timeline",
      label: racePlannerCopy.mobileNav.timeline,
      onClick: () => focusSection(sectionIds.timeline, "plan"),
    },
    {
      key: "pacing",
      label: racePlannerCopy.mobileNav.pacing,
      onClick: () => focusSection(sectionIds.pacing, "plan"),
    },
    {
      key: "intake",
      label: racePlannerCopy.mobileNav.intake,
      onClick: () => focusSection(sectionIds.intake, "plan"),
    },
  ];

  const handlePaceUpdate = useCallback(
    (minutes: number, seconds: number) => {
      const safeMinutes = Number.isFinite(minutes) && minutes >= 0 ? Math.floor(minutes) : 0;
      let safeSeconds = Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds) : 0;
      let normalizedMinutes = safeMinutes;
      if (safeSeconds >= 60) {
        normalizedMinutes += Math.floor(safeSeconds / 60);
        safeSeconds %= 60;
      }
      form.setValue("paceMinutes", normalizedMinutes, { shouldDirty: true, shouldValidate: true });
      form.setValue("paceSeconds", safeSeconds, { shouldDirty: true, shouldValidate: true });
      const convertedSpeed = paceToSpeedKph(normalizedMinutes, safeSeconds);
      if (convertedSpeed) {
        form.setValue("speedKph", Number(convertedSpeed.toFixed(2)), { shouldDirty: true, shouldValidate: true });
      }
      form.setValue("paceType", "pace", { shouldDirty: true, shouldValidate: true });
    },
    [form]
  );

  const handleSpeedUpdate = useCallback(
    (speed: number) => {
      const safeSpeed = Number.isFinite(speed) && speed >= 0 ? speed : 0;
      form.setValue("speedKph", safeSpeed, { shouldDirty: true, shouldValidate: true });
      const convertedPace = speedToPace(safeSpeed);
      if (convertedPace) {
        form.setValue("paceMinutes", convertedPace.minutes, { shouldDirty: true, shouldValidate: true });
        form.setValue("paceSeconds", convertedPace.seconds, { shouldDirty: true, shouldValidate: true });
      }
      form.setValue("paceType", "speed", { shouldDirty: true, shouldValidate: true });
    },
    [form]
  );

  const handleImportGpx = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const parsedGpx = parseGpx(content, racePlannerCopy);
      const fallbackDistance = parsedGpx.distanceKm || defaultValues.raceDistanceKm;
      const fallbackStations =
        // A GPX added to a race without profile keeps its catalog aid stations when the file has none.
        (elevationProfile.length === 0 ? keepCatalogAidStationsOnGpxImport(form.getValues("aidStations"), parsedGpx) : null) ??
        (parsedGpx.aidStations.length > 0
          ? parsedGpx.aidStations
          : [{ name: racePlannerCopy.defaults.finish, distanceKm: Number(fallbackDistance.toFixed(1)) }]);
      // The course D+ comes from the imported profile, never the planner default (2 200 m).
      const profileElevationGain = resolvePreviewElevationGain(null, parsedGpx.elevationProfile, defaultValues.elevationGain);

      if (parsedGpx.plannerValues) {
        const plannerAidStations = sanitizeAidStations(parsedGpx.plannerValues.aidStations);
        const mergedAidStations = plannerAidStations.length > 0 ? plannerAidStations : fallbackStations;
        const mergedValues: FormValues = {
          ...defaultValues,
          ...parsedGpx.plannerValues,
          raceDistanceKm: parsedGpx.plannerValues.raceDistanceKm ?? fallbackDistance,
          elevationGain: parsedGpx.plannerValues.elevationGain ?? profileElevationGain,
          aidStations: mergedAidStations,
          finishPlan: parsedGpx.plannerValues.finishPlan ?? defaultValues.finishPlan,
        };
        form.reset(mergedValues, { keepDefaultValues: true });
      } else {
        form.setValue("raceDistanceKm", Number(fallbackDistance.toFixed(1)));
        form.setValue("elevationGain", profileElevationGain);
        form.setValue("aidStations", fallbackStations);
      }

      setElevationProfile(parsedGpx.elevationProfile);
      setImportError(null);
      setHasImportedCourse(true);
      // A course imported into a new plan opens result first, like a plan created from the catalog.
      if (!activePlanId) openNewPlanResultFirst(null);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : racePlannerCopy.gpx.errors.unableToImport);
    } finally {
      event.target.value = "";
    }
  };

  const handleExportGpx = () => {
    const currentValues = form.getValues();
    const sanitizedStations = sanitizeAidStations(currentValues.aidStations);
    const finishPlan = sanitizeSegmentPlan(currentValues.finishPlan);
    const raceDistanceKm =
      Number.isFinite(currentValues.raceDistanceKm) && currentValues.raceDistanceKm !== null
        ? currentValues.raceDistanceKm
        : defaultValues.raceDistanceKm;

    const values: FormValues = {
      ...defaultValues,
      ...currentValues,
      raceDistanceKm,
      aidStations:
        sanitizedStations.length > 0
          ? sanitizedStations
          : [{ name: racePlannerCopy.defaults.finish, distanceKm: Number(raceDistanceKm.toFixed(1)) }],
      finishPlan,
    };

    const gpxContent = buildPlannerGpx(values, elevationProfile);
    const blob = new Blob([gpxContent], { type: "application/gpx+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trailplanner.gpx";
    link.click();
    URL.revokeObjectURL(url);
    trackPlanExported({
      format: "gpx",
      planState: activePlanId ? "saved" : "draft",
      aidStationCount: values.aidStations.length,
    });
  };

  const handlePrintAssistance = () => {
    if (typeof window === "undefined") return;
    if (!allowExport) { requestPremiumUpgrade(premiumCopy.printLocked, "print"); return; }
    writePlannerSnapshot();
    window.open(`/race-planner/print/assistance${activePlanId ? `?planId=${encodeURIComponent(activePlanId)}` : ""}`, "_blank", "noopener,noreferrer");
    trackPlanExported({
      format: "assistance_print",
      planState: activePlanId ? "saved" : "draft",
      aidStationCount: sanitizeAidStations(form.getValues().aidStations).length,
    });
  };

  const pagePaddingClass = enableMobileNav ? "pb-40 xl:pb-6" : "pb-6 xl:pb-6";
  const handleAddAidStation = useCallback(
    (station?: { name: string; distanceKm: number; waterRefill?: boolean; solidRefill?: boolean; assistanceAllowed?: boolean }) => {
      append({
        name: station?.name ?? formatAidStationName(racePlannerCopy.defaults.aidStationName, fields.length + 1),
        distanceKm: station?.distanceKm ?? 0,
        waterRefill: station?.waterRefill !== false,
        solidRefill: station?.solidRefill !== false,
        assistanceAllowed: station?.assistanceAllowed !== false,
      });
    },
    [append, fields.length, racePlannerCopy.defaults.aidStationName]
  );

  const handleRemoveAidStation = useCallback(
    (index: number) => {
      if (!Number.isInteger(index)) return;

      const current = form.getValues("aidStations");
      if (!Array.isArray(current) || index < 0 || index >= current.length) return;

      const nextStations = current.filter((_, stationIndex) => stationIndex !== index);
      replace(nextStations);
      form.setValue("aidStations", nextStations, { shouldDirty: true, shouldValidate: true });
    },
    [form, replace]
  );

  const handleSupplyDrop = useCallback(
    (aidStationIndex: number, productId: string, quantity = 1, options?: { source?: StationSupply["source"] }) => {
      const source =
        options?.source === "organizer" || options?.source === "runner" ? options.source : undefined;
      if (form.getValues(`aidStations.${aidStationIndex}.assistanceAllowed`) === false && source !== "organizer") return;
      const current = form.getValues(`aidStations.${aidStationIndex}.supplies`) ?? [];
      const sanitized = sanitizeSegmentPlan({ supplies: current }).supplies ?? [];
      const existing = sanitized.find((supply) => supply.productId === productId);
      const nextSupplies: StationSupply[] = existing
        ? sanitized.map((supply) =>
            supply.productId === productId
              ? {
                  ...supply,
                  quantity: supply.quantity + quantity,
                  ...(source ? { source } : {}),
                }
              : supply
          )
        : [...sanitized, { productId, quantity, ...(source ? { source } : {}) }];

      form.setValue(`aidStations.${aidStationIndex}.supplies`, nextSupplies, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [form]
  );

  const handleSupplyRemove = useCallback(
    (aidStationIndex: number, productId: string) => {
      const current = form.getValues(`aidStations.${aidStationIndex}.supplies`) ?? [];
      const sanitized = sanitizeSegmentPlan({ supplies: current }).supplies ?? [];
      const filtered = sanitized.filter((supply) => supply.productId !== productId);

      form.setValue(`aidStations.${aidStationIndex}.supplies`, filtered, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [form]
  );

  const handleStartSupplyDrop = useCallback((productId: string, quantity = 1) => {
    const current = form.getValues("startSupplies") ?? [];
    const sanitized = sanitizeSegmentPlan({ supplies: current }).supplies ?? [];
    const existing = sanitized.find((supply) => supply.productId === productId);
    const nextSupplies: StationSupply[] = existing
      ? sanitized.map((supply) =>
          supply.productId === productId ? { ...supply, quantity: supply.quantity + quantity } : supply
        )
      : [...sanitized, { productId, quantity }];

    form.setValue("startSupplies", nextSupplies, { shouldDirty: true, shouldValidate: true });
  }, [form]);

  const handleStartSupplyRemove = useCallback((productId: string) => {
    const current = form.getValues("startSupplies") ?? [];
    const sanitized = sanitizeSegmentPlan({ supplies: current }).supplies ?? [];
    const filtered = sanitized.filter((supply) => supply.productId !== productId);

    form.setValue("startSupplies", filtered, { shouldDirty: true, shouldValidate: true });
  }, [form]);

  const handleAutomaticFill = useCallback((options?: { useOrganizerProducts?: boolean }) => {
    if (segments.length === 0) return;
    const useOrganizerProducts = options?.useOrganizerProducts === true;
    const currentValues = form.getValues();
    const aidStations = currentValues.aidStations ?? [];

    const baseProductOptions = (() => {
      const mergedById = new Map(mergedFuelProducts.map((product) => [product.id, product]));

      const favoriteMatches = selectedProducts
        .map((favorite) => mergedById.get(favorite.id) ?? mergedFuelProducts.find((product) => product.slug === favorite.slug))
        .filter((product): product is FuelProduct => Boolean(product && (product.carbsGrams > 0 || product.sodiumMg > 0)));

      if (favoriteMatches.length > 0) {
        return favoriteMatches;
      }

      const favoriteIds = new Set(selectedProducts.map((product) => product.id));
      const favoriteSlugs = new Set(selectedProducts.map((product) => product.slug));
      const explicitlySelectedIds = new Set<string>();
      currentValues.startSupplies?.forEach((supply) => explicitlySelectedIds.add(supply.productId));
      currentValues.aidStations?.forEach((station) => {
        if (station.assistanceAllowed === false) return;
        station.supplies?.forEach((supply) => explicitlySelectedIds.add(supply.productId));
      });

      return mergedFuelProducts.filter((product) => {
        if (product.carbsGrams <= 0 && product.sodiumMg <= 0) return false;
        if (!organizerProductIds.has(product.id)) return true;
        return favoriteIds.has(product.id) || favoriteSlugs.has(product.slug) || explicitlySelectedIds.has(product.id);
      });
    })();

    const organizerProductsByAidStationIndex = new Map<number, FuelProduct[]>();
    aidStations.forEach((station, index) => {
      const selectedOrganizerProductIds = new Set(
        (station.supplies ?? [])
          .filter((supply) => supply.source === "organizer")
          .map((supply) => supply.productId)
      );
      if (!useOrganizerProducts && selectedOrganizerProductIds.size === 0) return;

      const products = getOrganizerSuggestionsForAidStation(organizerAidStationProducts, station)
        .map((suggestion) => suggestion.product)
        .filter((product): product is FuelProduct => Boolean(product && (product.carbsGrams > 0 || product.sodiumMg > 0)))
        .filter((product) => useOrganizerProducts || selectedOrganizerProductIds.has(product.id));
      if (products.length > 0) organizerProductsByAidStationIndex.set(index, products);
    });

    const getOrganizerProductsForTarget = (target: "start" | number) =>
      typeof target === "number" ? organizerProductsByAidStationIndex.get(target) ?? [] : [];

    const getOrganizerProductIdsForTarget = (target: "start" | number) =>
      new Set(getOrganizerProductsForTarget(target).map((product) => product.id));

    const getProductOptionsForTarget = (target: "start" | number, organizerOnly = false) => {
      if (organizerOnly) return getOrganizerProductsForTarget(target);
      const products = new Map(baseProductOptions.map((product) => [product.id, product]));
      getOrganizerProductsForTarget(target).forEach((product) => products.set(product.id, product));
      return Array.from(products.values());
    };

    const hasOrganizerOptions = Array.from(organizerProductsByAidStationIndex.values()).some((products) => products.length > 0);
    if (baseProductOptions.length === 0 && !hasOrganizerOptions) return;

    const buildPlanForTarget = (
      targetFuelGrams: number,
      targetSodiumMg: number,
      target: "start" | number,
      settings: { organizerOnly?: boolean } = {}
    ): StationSupply[] => {
      const safeTargetFuelGrams = Number.isFinite(targetFuelGrams) ? Math.max(0, targetFuelGrams) : 0;
      const safeTargetSodiumMg = Number.isFinite(targetSodiumMg) ? Math.max(0, targetSodiumMg) : 0;
      if (safeTargetFuelGrams <= 0 && safeTargetSodiumMg <= 0) return [];
      const productOptions = getProductOptionsForTarget(target, settings.organizerOnly);
      if (productOptions.length === 0) return [];
      const organizerIdsForTarget = getOrganizerProductIdsForTarget(target);

      const carbCandidates = productOptions
        .slice()
        .sort((a, b) => b.carbsGrams - a.carbsGrams)
        .slice(0, safeTargetFuelGrams > 0 && safeTargetSodiumMg > 0 ? 2 : 3);
      const sodiumCandidates = productOptions
        .slice()
        .sort((a, b) => b.sodiumMg - a.sodiumMg)
        .slice(0, safeTargetFuelGrams > 0 && safeTargetSodiumMg > 0 ? 1 : 3);
      const candidateProducts = Array.from(
        new Map(
          (safeTargetFuelGrams > 0 && safeTargetSodiumMg <= 0
            ? carbCandidates
            : safeTargetFuelGrams <= 0 && safeTargetSodiumMg > 0
              ? sodiumCandidates
              : [...carbCandidates, ...sodiumCandidates]
          ).map((product) => [product.id, product])
        ).values()
      ).slice(0, 3);
      const candidateOptions = candidateProducts.map((product) => ({
        id: product.id,
        carbs: Math.max(product.carbsGrams, 0),
        sodium: Math.max(product.sodiumMg ?? 0, 0),
      }));

      const minCarbs = Math.max(Math.min(...candidateOptions.map((option) => Math.max(option.carbs, 1))), 1);
      const minSodium = Math.max(Math.min(...candidateOptions.map((option) => Math.max(option.sodium, 1))), 1);
      const maxUnits = Math.min(
        12,
        Math.max(3, Math.ceil(safeTargetFuelGrams / minCarbs) + 2, Math.ceil(safeTargetSodiumMg / minSodium) + 1)
      );
      const best = { score: Number.POSITIVE_INFINITY, combo: [] as number[] };

      const evaluateCombo = (combo: number[]) => {
        const plannedCarbs = combo.reduce((total, qty, index) => total + qty * candidateOptions[index].carbs, 0);
        const plannedSodium = combo.reduce((total, qty, index) => total + qty * candidateOptions[index].sodium, 0);
        const carbDiff = Math.abs(plannedCarbs - safeTargetFuelGrams) / Math.max(safeTargetFuelGrams, 1);
        const sodiumDiff =
          safeTargetSodiumMg > 0 ? Math.abs(plannedSodium - safeTargetSodiumMg) / safeTargetSodiumMg : 0;
        const underfillPenalty = plannedCarbs < safeTargetFuelGrams ? 0.2 : 0;
        const itemPenalty = combo.reduce((sum, qty) => sum + qty, 0) * 0.01;
        const score = carbDiff * 1.5 + sodiumDiff * 0.5 + underfillPenalty + itemPenalty;

        if (score < best.score && (plannedCarbs > 0 || plannedSodium > 0)) {
          best.score = score;
          best.combo = combo.slice();
        }
      };

      const search = (index: number, combo: number[], totalUnits: number) => {
        if (index === candidateOptions.length) {
          evaluateCombo(combo);
          return;
        }

        const remainingSlots = maxUnits - totalUnits;
        for (let qty = 0; qty <= remainingSlots; qty += 1) {
          combo[index] = qty;
          search(index + 1, combo, totalUnits + qty);
        }
      };

      search(0, new Array(candidateOptions.length).fill(0), 0);

      if (best.score === Number.POSITIVE_INFINITY || best.combo.every((qty) => qty === 0)) {
        return [];
      }

      return best.combo
        .map((qty, index) => {
          const product = candidateProducts[index];
          return {
            productId: product.id,
            quantity: qty,
            ...(organizerIdsForTarget.has(product.id) ? { source: "organizer" as const } : {}),
          };
        })
        .filter((supply) => supply.quantity > 0);
    };

    const productsById = Object.fromEntries(mergedFuelProducts.map((product) => [product.id, product]));
    const inventory = new Map<string, number>();
    const balance = { carbs: 0, sodium: 0 };
    type SupplyTarget = "start" | number;
    const plannedSuppliesByTarget = new Map<SupplyTarget, StationSupply[]>();
    let lastAssistanceTarget: SupplyTarget = "start";
    const mergeSupplies = (base: StationSupply[], extra: StationSupply[]) => {
      const quantities = new Map<string, number>();
      const sources = new Map<string, StationSupply["source"]>();

      [...base, ...extra].forEach((supply) => {
        quantities.set(supply.productId, (quantities.get(supply.productId) ?? 0) + supply.quantity);
        if (supply.source === "organizer") sources.set(supply.productId, "organizer");
      });

      return [...quantities.entries()].map(([productId, quantity]) => {
        const source = sources.get(productId);
        return {
          productId,
          quantity,
          ...(source ? { source } : {}),
        };
      });
    };

    segments.forEach((segment, index) => {
      const pickupTarget: SupplyTarget | undefined = index === 0 ? "start" : segments[index - 1]?.aidStationIndex;
      const pickupAllowsAssistance =
        pickupTarget === "start" ||
        (typeof pickupTarget === "number" && aidStations[pickupTarget]?.assistanceAllowed !== false);

      if (pickupAllowsAssistance && pickupTarget !== undefined) {
        lastAssistanceTarget = pickupTarget;
      }

      consumeInventoryForTargets({
        inventory,
        productsById,
        balance,
        targetCarbs: segment.targetFuelGrams,
        targetSodium: segment.targetSodiumMg,
      });

      const remainingFuelGrams = Math.max(0, -balance.carbs);
      const remainingSodiumMg = Math.max(0, -balance.sodium);
      if (remainingFuelGrams <= 0 && remainingSodiumMg <= 0) return;

      const applySupplies = (target: SupplyTarget, supplies: StationSupply[]) => {
        if (supplies.length === 0) return;
        plannedSuppliesByTarget.set(target, mergeSupplies(plannedSuppliesByTarget.get(target) ?? [], supplies));
        addSuppliesToInventory(inventory, supplies);
        consumeInventoryForTargets({
          inventory,
          productsById,
          balance,
          targetCarbs: 0,
          targetSodium: 0,
        });
      };

      if (
        typeof pickupTarget === "number" &&
        aidStations[pickupTarget]?.assistanceAllowed === false &&
        organizerProductsByAidStationIndex.has(pickupTarget)
      ) {
        applySupplies(
          pickupTarget,
          buildPlanForTarget(remainingFuelGrams, remainingSodiumMg, pickupTarget, { organizerOnly: true })
        );
      }

      const remainingAfterOrganizerFuelGrams = Math.max(0, -balance.carbs);
      const remainingAfterOrganizerSodiumMg = Math.max(0, -balance.sodium);
      if (remainingAfterOrganizerFuelGrams <= 0 && remainingAfterOrganizerSodiumMg <= 0) return;

      applySupplies(
        lastAssistanceTarget,
        buildPlanForTarget(remainingAfterOrganizerFuelGrams, remainingAfterOrganizerSodiumMg, lastAssistanceTarget)
      );
    });

    form.setValue("startSupplies", plannedSuppliesByTarget.get("start") ?? [], {
      shouldDirty: true,
      shouldValidate: true,
    });
    aidStations.forEach((station, index) => {
      const supplies = plannedSuppliesByTarget.get(index) ?? [];
      form.setValue(`aidStations.${index}.supplies`, station.assistanceAllowed === false ? supplies.filter((supply) => supply.source === "organizer") : supplies, {
        shouldDirty: true,
        shouldValidate: true,
      });
    });
  }, [form, mergedFuelProducts, organizerAidStationProducts, organizerProductIds, segments, selectedProducts]);

  // New plan, result first (catalog creation, course imported into a new plan, visitor preview): once the
  // segments of that plan, the product list and the runner's favourites are ready, fill it with products for
  // its pace so the timeline shows a result before any setting. In a free preview the departure and the first
  // aid station stay editable; the rest is shown blurred behind the CTA. Never on the load of an existing plan,
  // and never over supplies already there (a visitor preview adopted after sign-up, a restored draft).
  useEffect(() => {
    if (!pendingNewPlanFill || pendingNewPlanFill.planId !== activePlanId) return;
    if (segments.length === 0 || fuelLoadStatus !== "ready" || mergedFuelProducts.length === 0) return;
    // An account's favourite products come with its profile: wait for it so the fill uses them.
    if (session?.accessToken && !session.isAnonymous && !runnerProfileLoaded) return;
    setPendingNewPlanFill(null);
    if (activePlanId && restoredDraftKeysRef.current.has(getRacePlannerDraftKey(activePlanId))) return;
    const current = form.getValues();
    const alreadyFilled =
      (current.startSupplies?.length ?? 0) > 0 ||
      (current.aidStations ?? []).some((station) => (station.supplies?.length ?? 0) > 0);
    if (!alreadyFilled) handleAutomaticFill();
  }, [
    activePlanId,
    form,
    fuelLoadStatus,
    handleAutomaticFill,
    mergedFuelProducts.length,
    pendingNewPlanFill,
    runnerProfileLoaded,
    segments.length,
    session?.accessToken,
    session?.isAnonymous,
  ]);

  const totalDistanceKm =
    (parsedValues.success ? parsedValues.data.raceDistanceKm : watchedValues?.raceDistanceKm) ??
    defaultValues.raceDistanceKm;
  const courseProfileAidStations = parsedValues.success ? parsedValues.data.aidStations : sanitizedWatchedAidStations;
  const elevationGainForSummary =
    (parsedValues.success ? parsedValues.data.elevationGain : watchedValues?.elevationGain) ??
    defaultValues.elevationGain;
  const waterBagLitersForSummary =
    (parsedValues.success ? parsedValues.data.waterBagLiters : watchedValues?.waterBagLiters) ??
    defaultValues.waterBagLiters;
  const durationSummary = pacingOverviewDuration
    ? formatMinutes(pacingOverviewDuration, racePlannerCopy.units)
    : "-";
  const fatigueSummary =
    fatigueLevelValue <= 0.33
      ? racePlannerCopy.sections.raceInputs.fields.fatigueLow
      : fatigueLevelValue >= 0.67
        ? racePlannerCopy.sections.raceInputs.fields.fatigueHigh
        : racePlannerCopy.sections.raceInputs.fields.fatigueMedium;
  const paceSummary =
    paceTypeValue === "speed"
      ? `${Math.max(0, speedKphValue).toFixed(1)} km/h`
      : formatPaceSummary(paceMinutesValue, paceSecondsValue);
  const courseStepSummary = racePlannerCopy.sections.layout.courseStepSummary
    .replace("{distance}", formatDistanceWithUnit(totalDistanceKm))
    .replace("{elevation}", Math.max(0, Math.round(elevationGainForSummary)).toString());
  const pacingStepSummary = racePlannerCopy.sections.layout.pacingStepSummary
    .replace("{pace}", paceSummary)
    .replace("{fatigue}", fatigueSummary)
    .replace("{duration}", durationSummary);
  const nutritionStepSummary = racePlannerCopy.sections.layout.nutritionStepSummary
    .replace("{carbs}", Math.max(0, Math.round(baseIntakeTargets.carbsPerHour)).toString())
    .replace("{water}", Math.max(0, Math.round(baseIntakeTargets.waterMlPerHour)).toString())
    .replace("{sodium}", Math.max(0, Math.round(baseIntakeTargets.sodiumMgPerHour)).toString())
    .replace("{waterBag}", Math.max(0, waterBagLitersForSummary).toFixed(1));
  const setupContent = (
    <PlannerSetupSteps
      ariaLabel={racePlannerCopy.sections.layout.setupStepsLabel}
      openStep={openSetupStep}
      onOpenStep={setOpenSetupStep}
      steps={[
        {
          id: "course",
          title: racePlannerCopy.sections.courseProfile.title,
          summary: courseStepSummary,
          content: (
            <CourseProfileSection
              sectionId={sectionIds.courseProfile}
              copy={racePlannerCopy}
              fileInputRef={fileInputRef}
              onImportGpx={handleImportGpx}
              onOpenRaceCatalog={() => setIsRaceCatalogOpen(true)}
              allowExport={allowExport}
              onExportGpx={handleExportGpx}
              onRequestExportUpgrade={() => requestPremiumUpgrade(premiumCopy.exportLocked)}
              importError={importError}
              register={register}
              elevationProfile={elevationProfile}
              aidStations={courseProfileAidStations}
              segments={segments}
              totalDistanceKm={totalDistanceKm}
              baseMinutesPerKm={baseMinutesPerKm}
              headingLevel="h3"
              showCollapseToggle={false}
              terrainContent={
                <CourseTerrainBlock
                  raceId={activePlan?.catalogRaceId ?? pendingCatalogRace?.id ?? null}
                  axisKm={Math.max(totalDistanceKm, elevationProfile.at(-1)?.distanceKm ?? 0, 1)}
                  insetLeft="46px"
                  insetRight="14px"
                  locale={locale === "fr" ? "fr" : "en"}
                  className="mt-1"
                />
              }
            />
          ),
        },
        {
          id: "pacing",
          title: racePlannerCopy.sections.raceInputs.pacingTitle,
          summary: pacingStepSummary,
          content: (
            <CommandCenter
              copy={racePlannerCopy}
              sectionIds={{ pacing: sectionIds.pacing, intake: sectionIds.intake }}
              sections={["pacing"]}
              headingLevel="h3"
              pacing={{
                durationMinutes: pacingOverviewDuration,
                paceType: paceTypeValue,
                paceMinutes: paceMinutesValue,
                paceSeconds: paceSecondsValue,
                speedKph: speedKphValue,
                fatigueLevel: fatigueLevelValue,
              }}
              register={register}
              onPaceChange={handlePaceUpdate}
              onSpeedChange={handleSpeedUpdate}
              formatDuration={(totalMinutes) => formatMinutes(totalMinutes, racePlannerCopy.units)}
            />
          ),
        },
        {
          id: "nutrition",
          title: racePlannerCopy.sections.raceInputs.nutritionTitle,
          summary: nutritionStepSummary,
          content: (
            <>
            <CommandCenter
              copy={racePlannerCopy}
              sectionIds={{ pacing: sectionIds.pacing, intake: sectionIds.intake }}
              sections={["intake"]}
              headingLevel="h3"
              pacing={{
                durationMinutes: pacingOverviewDuration,
                paceType: paceTypeValue,
                paceMinutes: paceMinutesValue,
                paceSeconds: paceSecondsValue,
                speedKph: speedKphValue,
                fatigueLevel: fatigueLevelValue,
              }}
              register={register}
              onPaceChange={handlePaceUpdate}
              onSpeedChange={handleSpeedUpdate}
              formatDuration={(totalMinutes) => formatMinutes(totalMinutes, racePlannerCopy.units)}
            />
            <PowderDosesPanel
              copy={racePlannerCopy.sections.raceInputs.powderDoses}
              products={undosedFuelProducts}
              relevantProductIds={powderDoseCandidateIds}
              doses={powderDosesValue}
              onChange={(next) => form.setValue("powderDoses", next, { shouldDirty: true })}
            />
            </>
          ),
        },
      ]}
    />
  );
  const contextualRaceNameForSample = pendingCatalogRace?.name ?? activePlan?.raceName ?? null;
  const planPrimaryContent = (
    <PlanPrimaryContent
      profileError={profileError}
      showProfileError={Boolean(session?.accessToken)}
      copy={racePlannerCopy}
      sectionIds={sectionIds}
      pacing={{
        durationMinutes: pacingOverviewDuration,
        paceType: paceTypeValue,
        paceMinutes: paceMinutesValue,
        paceSeconds: paceSecondsValue,
        speedKph: speedKphValue,
        fatigueLevel: fatigueLevelValue,
      }}
      setupContent={setupContent}
      register={register}
      segments={segments}
      sectionSegments={sanitizedSectionSegments}
      elevationProfile={elevationProfile}
      elevationSpread={elevationSpread}
      baseMinutesPerKm={baseMinutesPerKm}
      raceTotals={raceTotals}
      onPrintAssistance={handlePrintAssistance}
      onAutomaticFill={handleAutomaticFill}
      onAddAidStation={handleAddAidStation}
      onRemoveAidStation={handleRemoveAidStation}
      setValue={form.setValue}
      formatDistanceWithUnit={formatDistanceWithUnit}
      formatMinutes={(minutes) => formatMinutes(minutes, racePlannerCopy.units)}
      formatFuelAmount={formatFuelAmount}
      formatWaterAmount={formatWaterAmount}
      formatSodiumAmount={formatSodiumAmount}
      fuelProducts={fuelProductEstimates}
      favoriteProducts={selectedProducts}
      onFavoriteToggle={toggleProduct}
      localProductIds={localProductIds}
      organizerAidStationProducts={organizerAidStationProducts}
      startSupplies={startSupplies}
      onStartSupplyDrop={handleStartSupplyDrop}
      onStartSupplyRemove={handleStartSupplyRemove}
      onSupplyDrop={handleSupplyDrop}
      onSupplyRemove={handleSupplyRemove}
      allowAutoFill={allowAutoFill}
      allowExport={allowExport}
      premiumCopy={premiumCopy}
      onUpgrade={handlePremiumFeature}
      upgradeStatus={upgradeStatus}
      sampleMode={
        sampleAudience
          ? {
              editableItemCount: PLAN_SAMPLE_EDITABLE_ITEM_COUNT,
              onLockedAction: handleSampleLockedAction,
              lockedCta: (lockedAidStationCount: number) => (
                <PlanSampleLockedCta
                  audience={sampleAudience}
                  remainingAidStations={lockedAidStationCount}
                  coursePrice={courseOfferPrice.formatted}
                  annualPrice={annualOfferPrice.formatted}
                  onUnlock={handleVisitorUnlock}
                  onCreateAccount={handleVisitorSave}
                  unlockHref={activePlanId ? `/premium?planId=${encodeURIComponent(activePlanId)}` : "/premium"}
                />
              ),
            }
          : undefined
      }
      setupAfterPlan={sampleAudience === "visitor"}
      raceName={contextualRaceNameForSample ?? (planName.trim() || null)}
      renderChronology={renderChronology}
      weatherContent={
        <CoursePlanWeather
          raceId={activePlan?.catalogRaceId ?? pendingCatalogRace?.id ?? null}
          segments={segments}
          locale={locale === "fr" ? "fr" : "en"}
        />
      }
      topContent={
        sampleAudience ? (
          <PlanSampleBanner
            audience={sampleAudience}
            raceName={contextualRaceNameForSample}
            unlockHref={activePlanId ? `/premium?planId=${encodeURIComponent(activePlanId)}` : "/premium"}
          />
        ) : null
      }
    />
  );

  const settingsContent = (
    <>
      <PlannerRightPanel
        planManagerProps={{
          copy: racePlannerCopy.account,
          planStatus,
          accountMessage,
          accountError,
          savedPlans: visibleSavedPlans,
          races,
          userId: session?.id,
          deletingPlanId,
          sessionEmail: session?.email,
          showPlanLimitUpsell: planLimitReached && !isPremium,
          premiumCopy,
          onRefreshPlans: handleRefreshPlans,
          onLoadPlan: (plan) => {
            handleLoadPlan(plan);
          },
          onRenamePlan: handleRenamePlan,
          onDeletePlan: handleDeletePlanWithUndo,
          onNewPlanGlobal: () => setIsRaceSelectorOpen(true),
          onDeleteRace: async (raceId) => {
            await handleDeleteRace(raceId);
          },
        }}
      />
      <RaceSelector
        races={races}
        userId={session?.id}
        isOpen={isRaceSelectorOpen}
        onClose={() => setIsRaceSelectorOpen(false)}
        onRaceSelected={(raceId) => {
          handlePickCatalogRace(raceId);
          setIsRaceSelectorOpen(false);
        }}
        onCreateRace={async (values) => {
          const race = await handleCreateRace({
            name: values.name,
            distance_km: values.distance_km,
            elevation_gain_m: values.elevation_gain_m,
            elevation_loss_m: values.elevation_loss_m,
            location_text: values.location_text,
            race_date: values.race_date,
            aid_stations: values.aid_stations,
            gpx_content: values.gpx_content,
          });
          return race;
        }}
      />
    </>
  );

  const handleSaveWithToast = useCallback(async () => {
    const savedPlan = await handleSavePlan();
    if (!savedPlan) return;

    // A free plan row drops the aid-station preparation (sanitize_runner_free_plan): keep the local draft so
    // the first aid station survives until the course is unlocked.
    if (!isFreeSample) {
      clearRacePlannerDraft(activePlanId);
      if (savedPlan.id !== activePlanId) {
        clearRacePlannerDraft(savedPlan.id);
      }
    }

    const savedTime = new Date().toLocaleTimeString(locale === "fr" ? "fr-FR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });

    showPlannerToast({
      message: racePlannerCopy.page.savedAt.replace("{time}", savedTime),
      durationMs: 4_000,
    });
  }, [activePlanId, handleSavePlan, isFreeSample, locale, racePlannerCopy.page.savedAt, showPlannerToast]);

  if (isLoading) return <PageLoadingSkeleton />;

  const raceNameForSaveBar =
    activePlan?.raceName ??
    (activePlan?.catalogRaceId ? races.find((race) => race.id === activePlan.catalogRaceId)?.name : null) ??
    "Sans course";
  const planNameForSaveBar = planName.trim() || racePlannerCopy.account.plans.defaultName;
  const contextualRaceName = pendingCatalogRace?.name ?? activePlan?.raceName ?? null;
  const pagePlanTitle = racePlannerCopy.page.newPlanTitle;
  // In runner mode, a visitor arriving from a public course page gets the
  // account-free estimate instead of an account wall. The legacy guest planner
  // (runner mode off) keeps loading the course directly.
  const isQuickEstimateEntry = Boolean(runnerEnabled === true && (!session || session.isAnonymous) && pendingCatalogRaceId && !hasImportedCourse);
  // The planner mobile bar (Importer / Timeline / …) has no use on the estimate and would sit on the visitor save bar.
  const hideMobileNav = sampleAudience === "visitor" || isQuickEstimateEntry;
  const raceReturnPath = pendingCatalogRaceId
    ? `/race-planner?catalogRaceId=${encodeURIComponent(pendingCatalogRaceId)}`
    : "/race-planner";
  const appBridgeUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://pace-yourself.com"}/race-planner${activePlanId ? `?planId=${encodeURIComponent(activePlanId)}` : ""}`;
  const saveBarContextLabel = `${raceNameForSaveBar} — ${planNameForSaveBar}`;
  const hasBlockingOverlayOpen =
    isRaceSelectorOpen || isRaceCatalogOpen || upgradeDialogOpen;
  const shouldShowSaveBar = hasUnsavedChanges && !hasBlockingOverlayOpen;
  const saveBarDisabled = authStatus === "checking" || !canSavePlan;
  const saveBarContent = (
    <PlanSaveBar
      isVisible={shouldShowSaveBar}
      isSaving={planStatus === "saving"}
      isDisabled={saveBarDisabled}
      unsavedLabel={racePlannerCopy.account.plans.unsavedChanges}
      saveLabel={racePlannerCopy.account.plans.save}
      contextLabel={saveBarContextLabel}
      errorMessage={accountError}
      onSave={handleSaveWithToast}
    />
  );

  return (
    <>
      {plannerToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-emerald-300/50 bg-card/95 px-4 py-3 text-sm text-foreground shadow-2xl backdrop-blur dark:border-emerald-400/40 dark:bg-slate-950/95 dark:text-slate-50"
        >
          <span className="flex-1">{plannerToast.message}</span>
          {plannerToast.actionLabel && plannerToast.onAction ? (
            <button
              type="button"
              className="rounded-md px-2 py-1 text-sm font-semibold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-200"
              onClick={() => {
                plannerToast.onAction?.();
                setPlannerToast(null);
              }}
            >
              {plannerToast.actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className={`space-y-6 ${pagePaddingClass} print:hidden`}>
        {currentRunnerAccess?.mode && currentRunnerAccess.mode !== "real" ? <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-900">Simulation : {currentRunnerAccess.mode}</p> : null}
        <div className="space-y-3">
          <nav aria-label={racePlannerCopy.page.breadcrumbLabel} className="text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href="/" className="underline-offset-4 transition hover:text-foreground hover:underline">
                  {racePlannerCopy.page.breadcrumbHome}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              {pendingCatalogRace?.slug ? (
                <>
                  <li>
                    <Link href={`/courses/${pendingCatalogRace.slug}`} className="underline-offset-4 transition hover:text-foreground hover:underline">
                      {pendingCatalogRace.name}
                    </Link>
                  </li>
                  <li aria-hidden="true">/</li>
                </>
              ) : null}
              <li aria-current="page" className="font-medium text-foreground">{pagePlanTitle}</li>
            </ol>
          </nav>
          <h1 className={isQuickEstimateEntry || isVisitor ? "sr-only" : "text-3xl font-semibold tracking-tight text-foreground dark:text-slate-50"}>
            {pagePlanTitle}
          </h1>
        </div>
        {runnerEnabled === false ? <GuestSaveBanner isAuthed={isAuthed} /> : null}
        {runnerEnabled === null ? <p role="status">{locale === "fr" ? "Chargement des accès…" : "Loading access…"}</p> : sampleAudience === "visitor" ? (
          <div className="space-y-6">
          <EstimateJourney
            current={4}
            className="journey-step-in"
            onStepClick={(step: EstimateJourneyStep) => {
              if (step === 1) {
                setIsRaceCatalogOpen(true);
                return;
              }
              // Back to the estimate (allure prefilled from this session).
              setVisitorPlanOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
          <RacePlannerLayout
            className="space-y-6 pb-24"
            planContent={planPrimaryContent}
            settingsContent={
              <VisitorPlanRecap
                raceName={contextualRaceName}
                distanceLabel={`${totalDistanceKm.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`}
                elevationLabel={`${Math.max(0, Math.round(elevationGainForSummary)).toLocaleString("fr-FR")} m D+`}
                durationLabel={durationSummary}
                aidStationCount={courseProfileAidStations.length}
                onChooseAnotherRace={() => setIsRaceCatalogOpen(true)}
              />
            }
            floatingFooter={
              <VisitorPlanUnlockBar
                remainingAidStations={Math.max(0, courseProfileAidStations.length - 1)}
                coursePrice={courseOfferPrice.formatted}
                onUnlock={handleVisitorUnlock}
              />
            }
            mobileView={mobileView}
            onMobileViewChange={setMobileView}
            planLabel={racePlannerCopy.sections.summary.title}
            settingsLabel={locale === "fr" ? "Ta course" : "Your race"}
            isSettingsCollapsed={isSettingsCollapsed}
            onSettingsToggle={() => setIsSettingsCollapsed((collapsed) => !collapsed)}
            settingsCount={0}
            collapseSettingsLabel={racePlannerCopy.sections.layout.collapsePanel}
            expandSettingsLabel={racePlannerCopy.sections.layout.expandPanel}
          />
          </div>
        ) : isQuickEstimateEntry ? (
          <QuickRaceEstimate
            race={pendingCatalogRace}
            onChangeRace={() => setIsRaceCatalogOpen(true)}
            onOpenPlan={(flatPaceMinPerKm) => void handleOpenVisitorPlan(flatPaceMinPerKm)}
            isOpeningPlan={isOpeningVisitorPlan}
            openPlanError={accountError}
          />
        ) : runnerEnabled && (!session || session.isAnonymous) && Boolean(contextualRaceName || pendingCatalogRaceId || hasImportedCourse) ? (
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold">
              {contextualRaceName
                ? locale === "fr" ? `Estimer ${contextualRaceName}` : `Estimate ${contextualRaceName}`
                : locale === "fr" ? "Crée ton compte pour préparer ta course" : "Create an account to prepare your race"}
            </h2>
            {pendingCatalogRace ? (
              <dl className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:grid-cols-3">
                <div><dt className="text-xs text-muted-foreground">Distance</dt><dd className="font-semibold">{pendingCatalogRace.distanceKm != null ? `${pendingCatalogRace.distanceKm} km` : "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">D+</dt><dd className="font-semibold">{pendingCatalogRace.elevationGainM != null ? `${Math.round(pendingCatalogRace.elevationGainM)} m` : "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Date</dt><dd className="font-semibold">{pendingCatalogRace.date ? new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { dateStyle: "medium" }).format(new Date(pendingCatalogRace.date)) : "—"}</dd></div>
              </dl>
            ) : null}
            <p>{locale === "fr" ? "Ton estimation est gratuite et sera enregistrée dans ton compte." : "Your free estimate will be saved to your account."}</p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={{ pathname: "/sign-up", query: { returnPath: raceReturnPath } }}
                className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {locale === "fr" ? "Créer mon compte" : "Create account"}
              </Link>
              <Link
                href={{ pathname: "/sign-in", query: { returnPath: raceReturnPath } }}
                className="inline-flex min-h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-semibold hover:bg-accent"
              >
                {locale === "fr" ? "Me connecter" : "Sign in"}
              </Link>
            </div>
          </section>
        ) : runnerEnabled && session && !session.isAnonymous && !runnerProfileLoaded && !activePlanId ? (
          <PageLoadingSkeleton />
        ) : runnerEnabled && session && !session.isAnonymous && !runnerProfileReady && !activePlanId ? (
          <RunnerProfileStep token={session!.accessToken} locale={locale} onComplete={(profile) => {
            setRunnerProfileState({ userId: session!.id!, status: "loaded", profile });
            form.setValue("waterBagLiters", profile.waterBagLiters ?? 1.5);
            form.setValue("targetIntakePerHour", profile.defaultCarbsGPerHour ?? 60);
            const pacing = buildPacingDefaultsFromFlatPace(profile.comfortableFlatPaceMinPerKm ?? 7.5);
            form.setValue("paceType", pacing.paceType); form.setValue("paceMinutes", pacing.paceMinutes);
            form.setValue("paceSeconds", pacing.paceSeconds); form.setValue("speedKph", pacing.speedKph);
          }} />
        ) : runnerEnabled && !activePlanId && !hasImportedCourse ? (
          <section aria-label={locale === "fr" ? "Choisis ta course" : "Choose your race"}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".gpx,application/gpx+xml"
              className="hidden"
              onChange={handleImportGpx}
            />
            {importError ? <p className="mb-4 text-sm text-red-600" role="alert">{importError}</p> : null}
            <PlannerLanding
              showJourney={isVisitor}
              onBrowseRaces={() => setIsRaceCatalogOpen(true)}
              onImportGpx={() => fileInputRef.current?.click()}
            />
          </section>
        ) : runnerEnabled && !runnerCanViewDetails ? (
          <div className="space-y-6">
            <RacePlannerLayout
              className="space-y-6"
              planContent={planPrimaryContent}
              settingsContent={settingsContent}
              floatingFooter={saveBarContent}
              mobileView={mobileView}
              onMobileViewChange={setMobileView}
              planLabel={racePlannerCopy.sections.summary.title}
              settingsLabel={racePlannerCopy.account.plans.title}
              isSettingsCollapsed={isSettingsCollapsed}
              onSettingsToggle={() => setIsSettingsCollapsed((collapsed) => !collapsed)}
              settingsCount={visibleSavedPlans.length}
              collapseSettingsLabel={racePlannerCopy.sections.layout.collapsePanel}
              expandSettingsLabel={racePlannerCopy.sections.layout.expandPanel}
            />
            <RunnerAppBridge
              context="estimate"
              courseName={contextualRaceName ?? planNameForSaveBar}
              universalUrl={appBridgeUrl}
              racebookAvailable={false}
            />
          </div>
        ) : <fieldset disabled={runnerEnabled && !runnerCanEdit} className="min-w-0">
        {runnerEnabled && !runnerCanEdit ? <p role="status" className="mb-4">{locale === "fr" ? "Ton plan reste consultable. Débloque cette course ou réabonne-toi pour le modifier." : "Your plan remains readable. Unlock this race or subscribe to edit."} <Link href={`/premium?planId=${activePlanId}`} className="underline">{locale === "fr" ? "Voir les offres" : "View offers"}</Link></p> : null}
        <RacePlannerLayout
          className="space-y-6"
          planContent={planPrimaryContent}
          settingsContent={settingsContent}
          floatingFooter={saveBarContent}
          mobileView={mobileView}
          onMobileViewChange={setMobileView}
          planLabel={racePlannerCopy.sections.summary.title}
          settingsLabel={racePlannerCopy.account.plans.title}
          isSettingsCollapsed={isSettingsCollapsed}
          onSettingsToggle={() => setIsSettingsCollapsed((collapsed) => !collapsed)}
          settingsCount={visibleSavedPlans.length}
          collapseSettingsLabel={racePlannerCopy.sections.layout.collapsePanel}
          expandSettingsLabel={racePlannerCopy.sections.layout.expandPanel}
        />
        </fieldset>}

        {enableMobileNav && !hideMobileNav ? (
          <div className="fixed bottom-4 left-4 right-4 z-30 xl:hidden">
            <div className="rounded-full border border-border bg-card/95 px-2 py-2 shadow-lg shadow-emerald-500/20 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
              <div className="grid grid-cols-4 gap-2 text-xs font-semibold text-foreground dark:text-slate-100">
                {mobileNavActions.map((action) => (
                  <button
                    key={action.key}
                    type="button"
                    className="flex items-center justify-center rounded-full px-3 py-2 text-center transition hover:bg-muted active:translate-y-[1px] dark:hover:bg-slate-800/80"
                    onClick={action.onClick}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        <RaceCatalogModal
          open={isRaceCatalogOpen}
          isSubmittingId={catalogSubmissionId}
          accessToken={session?.accessToken}
          isAdmin={Boolean(isAdmin)}
          copy={{ ...racePlannerCopy.raceCatalog, units: racePlannerCopy.units }}
          onClose={() => setIsRaceCatalogOpen(false)}
          onUseRace={handlePickCatalogRace}
        />


        {upgradeDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 py-8 backdrop-blur">
            <div className="relative w-full max-w-xl space-y-4 rounded-lg border border-emerald-300/30 bg-card p-6 shadow-2xl dark:bg-slate-950">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold text-foreground dark:text-slate-50">
                    {premiumCopy.premiumModal.title}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {premiumCopy.premiumModal.description}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setUpgradeDialogOpen(false);
                    setUpgradeError(null);
                  }}
                >
                  {premiumCopy.premiumModal.cancel}
                </Button>
              </div>

              <div className="rounded-md border border-emerald-300/30 bg-emerald-300/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-50">
                <p className="font-semibold">
                  {premiumCopy.premiumModal.priceLabel}:{" "}
                  {canOfferCourseUnlock && courseOfferPrice.formatted
                    ? locale === "fr"
                      ? `${courseOfferPrice.formatted} pour cette course${annualOfferPrice.formatted ? ` ou ${annualOfferPrice.formatted}/an pour toutes tes courses` : ""}`
                      : `${courseOfferPrice.formatted} for this race${annualOfferPrice.formatted ? ` or ${annualOfferPrice.formatted}/year for every race` : ""}`
                    : premiumPriceDisplay}
                </p>
                {upgradeReason === "plans" ? (
                  <p className="text-xs text-emerald-600/90 dark:text-emerald-100/80">
                    {premiumCopy.planLimitReached}
                  </p>
                ) : null}
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {premiumCopy.premiumModal.featuresTitle}
                </p>
                <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                  {premiumCopy.premiumModal.features.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span aria-hidden className="mt-[2px] text-emerald-600 dark:text-emerald-300">
                        •
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {upgradeError ? <p className="text-sm text-red-300">{upgradeError}</p> : null}

              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setUpgradeDialogOpen(false);
                    setUpgradeError(null);
                  }}
                >
                  {premiumCopy.premiumModal.cancel}
                </Button>
                {canOfferCourseUnlock ? (
                  <>
                    <Button type="button" variant="outline" onClick={() => void handleUpgrade("annual")} disabled={upgradeStatus === "opening"}>
                      {premiumCopy.premiumModal.subscribe}
                    </Button>
                    <Button type="button" onClick={() => void handleUpgrade("course")} disabled={upgradeStatus === "opening"}>
                      {upgradeStatus === "opening"
                        ? premiumCopy.opening
                        : locale === "fr"
                          ? `Débloquer cette course${courseOfferPrice.formatted ? ` · ${courseOfferPrice.formatted}` : ""}`
                          : `Unlock this race${courseOfferPrice.formatted ? ` · ${courseOfferPrice.formatted}` : ""}`}
                    </Button>
                  </>
                ) : (
                  <Button type="button" onClick={() => void handleUpgrade("annual")} disabled={upgradeStatus === "opening"}>
                    {upgradeStatus === "opening"
                      ? premiumCopy.opening
                      : isGuestSession
                        ? t.auth.signUp.submit
                        : premiumCopy.premiumModal.subscribe}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      {segments.length > 0 && runnerCanViewDetails ? (
        usePrintLayoutV2 ? (
          <PrintablePlanV2
            segments={segments}
            raceName={printableRaceName}
            exportDate={exportDate}
            strategy={baseIntakeTargets}
            products={mergedFuelProducts}
            copy={racePlannerCopy}
            locale={locale}
            formatDistanceWithUnit={formatDistanceWithUnit}
          />
        ) : (
          <div className="hidden rounded-lg border border-slate-300 bg-white p-4 text-slate-900 shadow-sm print:block">
            <div className="mb-3">
              <p className="text-sm font-semibold">{racePlannerCopy.sections.timeline.printView.title}</p>
              <p className="text-xs text-slate-600">{racePlannerCopy.sections.timeline.printView.description}</p>
            </div>
            <div className="overflow-hidden rounded-md border border-slate-200">
              <table className="min-w-full border-collapse text-xs leading-6">
                <thead className="bg-slate-50 text-slate-900">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">#</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.from}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.checkpoint}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.distance}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.segment}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.eta}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.segmentTime}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.fuel}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.water}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.sodium}
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">
                      {racePlannerCopy.sections.timeline.printView.columns.pickup}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {segments.map((segment, index) => {
                    const rowBorder = index === segments.length - 1 ? "" : "border-b border-slate-200";
                    return (
                      <tr key={`${segment.checkpoint}-print-${segment.distanceKm}`} className="align-top">
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>{index + 1}</td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          <div className="font-semibold">{segment.from}</div>
                          <div className="text-[10px] text-slate-600">
                            {formatDistanceWithUnit(segment.startDistanceKm)}
                          </div>
                        </td>
                        <td className={`${rowBorder} px-3 py-2`}>
                          <div className="font-semibold">{segment.checkpoint}</div>
                          <div className="text-[10px] text-slate-600">
                            {racePlannerCopy.sections.timeline.segmentLabel.replace(
                              "{distance}",
                              segment.segmentKm.toFixed(1)
                            )}
                          </div>
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          {formatDistanceWithUnit(segment.distanceKm)}
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          {racePlannerCopy.sections.timeline.segmentDistanceBetween.replace(
                            "{distance}",
                            segment.segmentKm.toFixed(1)
                          )}
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          {formatMinutes(segment.etaMinutes, racePlannerCopy.units)}
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          {formatMinutes(segment.segmentMinutes, racePlannerCopy.units)}
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          <div>{formatFuelAmount(segment.plannedFuelGrams)}</div>
                          <div className="text-[10px] text-slate-600">
                            {racePlannerCopy.sections.timeline.targetLabel}: {formatFuelAmount(segment.targetFuelGrams)}
                          </div>
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          <div>{formatWaterAmount(segment.plannedWaterMl)}</div>
                          <div className="text-[10px] text-slate-600">
                            {racePlannerCopy.sections.timeline.targetLabel}: {formatWaterAmount(segment.targetWaterMl)}
                          </div>
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          <div>{formatSodiumAmount(segment.plannedSodiumMg)}</div>
                          <div className="text-[10px] text-slate-600">
                            {racePlannerCopy.sections.timeline.targetLabel}: {formatSodiumAmount(segment.targetSodiumMg)}
                          </div>
                        </td>
                        <td className={`${rowBorder} px-3 py-2 text-slate-700`}>
                          {segment.isFinish ? "–" : segment.pickupGels ?? "–"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

    </>
  );

  }
