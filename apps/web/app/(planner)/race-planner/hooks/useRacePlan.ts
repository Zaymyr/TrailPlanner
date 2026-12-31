"use client";

import { z } from "zod";
import { sanitizePowderDoses } from "@trailplanner/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { UseFormReturn } from "react-hook-form";

import { defaultFuelProducts } from "../../../../lib/default-products";
import { readLocalProducts } from "../../../../lib/local-products";
import { fuelProductSchema, type FuelProduct } from "../../../../lib/product-types";
import type { RacePlannerTranslations } from "../../../../locales/types";
import type { UserEntitlements } from "../../../../lib/entitlements";
import type { ElevationPoint, FormValues, Race, SavedPlan } from "../types";
import { useVerifiedSession } from "../../../hooks/useVerifiedSession";
import {
  dedupeAidStations,
  resolveLoadedAidStations,
  sanitizeAidStations,
  sanitizeElevationProfile,
  sanitizePlannerValues,
  sanitizeSectionSegments,
  sanitizeSegmentPlan,
} from "../utils/plan-sanitizers";
import { catalogCourseToParsedGpx, mapCatalogAidStations, resolvePreviewElevationGain, type CatalogAidStationRow } from "../utils/catalog-preview";
import type { CatalogCourse } from "../../../../lib/race-gpx-course";
import { trackPlanPersisted } from "../../../../lib/product-analytics";

const productListSchema = z.object({ products: z.array(fuelProductSchema) });

const mergeFuelProducts = (primary: FuelProduct[], secondary: FuelProduct[]) => {
  const productsById = new Map<string, FuelProduct>();
  primary.forEach((product) => productsById.set(product.id, product));
  secondary.forEach((product) => {
    if (!productsById.has(product.id)) {
      productsById.set(product.id, product);
    }
  });
  return Array.from(productsById.values());
};

const mapSavedPlan = (row: Record<string, unknown>): SavedPlan | null => {
  const id = typeof row.id === "string" ? row.id : undefined;
  const name = typeof row.name === "string" ? row.name : undefined;
  const updatedAt =
    typeof row.updated_at === "string"
      ? row.updated_at
      : typeof row.updatedAt === "string"
        ? row.updatedAt
        : new Date().toISOString();

  if (!id || !name) return null;

  const plannerValues =
    sanitizePlannerValues((row.planner_values ?? row.plannerValues) as Partial<FormValues>) ?? {};
  const elevationProfile = sanitizeElevationProfile(
    (row.elevation_profile ?? row.elevationProfile) as ElevationPoint[]
  );

  // race_id is the FK column (renamed from catalog_race_id)
  const rawPlannerValues = row.planner_values ?? row.plannerValues;
  const plannerValuesRecord = rawPlannerValues && typeof rawPlannerValues === "object" && !Array.isArray(rawPlannerValues)
    ? rawPlannerValues as Record<string, unknown>
    : null;
  const catalogRaceId =
    typeof row.race_id === "string"
      ? row.race_id
      : typeof row.catalog_race_id === "string"
        ? row.catalog_race_id
        : typeof plannerValuesRecord?.catalogRaceId === "string"
          ? plannerValuesRecord.catalogRaceId
          : null;

  const racesJoin = row.races as { name?: string } | null | undefined;
  const raceName = racesJoin?.name ?? null;

  return {
    id,
    name,
    updatedAt,
    plannerValues,
    elevationProfile,
    catalogRaceId,
    raceName,
  };
};

const mapRace = (row: Record<string, unknown>): Race | null => {
  const id = typeof row.id === "string" ? row.id : undefined;
  const name = typeof row.name === "string" ? row.name : undefined;
  if (!id || !name) return null;
  return {
    id,
    name,
    distanceKm: typeof row.distance_km === "number" ? row.distance_km : 0,
    elevationGainM: typeof row.elevation_gain_m === "number" ? row.elevation_gain_m : 0,
    elevationLossM: typeof row.elevation_loss_m === "number" ? row.elevation_loss_m : null,
    locationText: typeof row.location_text === "string" ? row.location_text : null,
    isPublic: row.is_public === true,
    createdBy: typeof row.created_by === "string" ? row.created_by : null,
    gpxStoragePath: typeof row.gpx_storage_path === "string" ? row.gpx_storage_path : null,
  };
};

type UseRacePlanParams = {
  racePlannerCopy: RacePlannerTranslations;
  premiumCopy: RacePlannerTranslations["account"]["premium"];
  defaultValues: FormValues;
  form: UseFormReturn<FormValues>;
  parsedValues: z.SafeParseReturnType<FormValues, FormValues>;
  elevationProfile: ElevationPoint[];
  setElevationProfile: Dispatch<SetStateAction<ElevationPoint[]>>;
  setIsRaceCatalogOpen: (open: boolean) => void;
  setCatalogSubmissionId: (id: string | null) => void;
  entitlements: UserEntitlements;
  setUpgradeDialogOpen: (open: boolean) => void;
  setUpgradeError: (message: string | null) => void;
  setUpgradeReason: (reason: "autoFill" | "print" | "plans") => void;
  onSessionCleared?: () => void;
};

export const useRacePlan = ({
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
  onSessionCleared,
}: UseRacePlanParams) => {
  const { session, isLoading: isSessionLoading } = useVerifiedSession();
  const [planName, setPlanName] = useState("");
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [races, setRaces] = useState<Race[]>([]);
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [planStatus, setPlanStatus] = useState<"idle" | "saving">("idle");
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [fuelProducts, setFuelProducts] = useState<FuelProduct[]>(defaultFuelProducts);
  const [localProductIds, setLocalProductIds] = useState<string[]>([]);
  const [fuelLoadStatus, setFuelLoadStatus] = useState<"loading" | "ready">("loading");
  // Track the elevation profile at the time of last save or load, to detect unsaved changes
  const savedElevationRef = useRef<ElevationPoint[]>([]);
  const [savedElevationGeneration, setSavedElevationGeneration] = useState(0);
  const authStatus: "idle" | "signingIn" | "signingUp" | "checking" = isSessionLoading ? "checking" : "idle";

  const planLimitReached = useMemo(() => {
    return (
      !entitlements.isPremium &&
      Number.isFinite(entitlements.planLimit) &&
      savedPlans.length >= entitlements.planLimit
    );
  }, [entitlements.isPremium, entitlements.planLimit, savedPlans.length]);

  const canSavePlan = useMemo(() => {
    return (
      entitlements.isPremium ||
      !planLimitReached ||
      Boolean(savedPlans.find((plan) => plan.id === activePlanId))
    );
  }, [activePlanId, entitlements.isPremium, planLimitReached, savedPlans]);

  const requestPremiumUpgrade = useCallback(
    (message?: string, reason: "autoFill" | "print" | "plans" = "plans") => {
      if (message) {
        setAccountError(message);
      }
      setUpgradeReason(reason);
      setUpgradeDialogOpen(true);
      setUpgradeError(null);
    },
    [setAccountError, setUpgradeDialogOpen, setUpgradeError, setUpgradeReason]
  );

  const refreshSavedPlans = useCallback(
    async (accessToken: string) => {
      try {
        const response = await fetch("/api/plans", {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        });

        if (!response.ok) {
          setAccountError(racePlannerCopy.account.errors.fetchFailed);
          return;
        }

        const data = (await response.json()) as { plans?: Record<string, unknown>[] };
        const parsedPlans = (data.plans ?? [])
          .map((plan) => mapSavedPlan(plan))
          .filter((plan): plan is SavedPlan => Boolean(plan));
        setSavedPlans(parsedPlans);

        const refreshedActivePlan = activePlanId
          ? parsedPlans.find((plan) => plan.id === activePlanId)
          : null;
        if (
          refreshedActivePlan &&
          Object.prototype.hasOwnProperty.call(
            refreshedActivePlan.plannerValues,
            "organizerAidStationProducts"
          )
        ) {
          form.setValue(
            "organizerAidStationProducts",
            refreshedActivePlan.plannerValues.organizerAidStationProducts ?? {},
            { shouldDirty: false, shouldValidate: false }
          );
        }
      } catch (error) {
        console.error("Unable to fetch saved plans", error);
        setAccountError(racePlannerCopy.account.errors.fetchFailed);
      }
    },
    [activePlanId, form, racePlannerCopy.account.errors.fetchFailed]
  );

  const refreshRaces = useCallback(async (accessToken: string) => {
    try {
      const response = await fetch("/api/races", {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { races?: Record<string, unknown>[] };
      const parsed = (data.races ?? [])
        .map((r) => mapRace(r))
        .filter((r): r is Race => Boolean(r));
      setRaces(parsed);
    } catch (error) {
      console.error("Unable to fetch races", error);
    }
  }, []);

  const previousContextRef = useRef<string | null>(null);

  useEffect(() => {
    const accessToken = session?.accessToken ?? null;
    const contextKey = `${accessToken ?? "anon"}:self`;

    if (!accessToken) {
      if (previousContextRef.current) {
        setAccountMessage(null);
        setAccountError(null);
        setSavedPlans([]);
        setRaces([]);
        setActivePlanId(null);
        setPlanName("");
        onSessionCleared?.();
      }
      previousContextRef.current = null;
      return;
    }

    if (previousContextRef.current !== contextKey) {
      previousContextRef.current = contextKey;
      setAccountError(null);
      setAccountMessage(racePlannerCopy.account.messages.signedIn);
      setSavedPlans([]);
      setRaces([]);
      setActivePlanId(null);
      setPlanName("");
      void refreshSavedPlans(accessToken);
      void refreshRaces(accessToken);
    }
  }, [
    onSessionCleared,
    racePlannerCopy.account.messages.signedIn,
    refreshRaces,
    refreshSavedPlans,
    session?.accessToken,
  ]);

  useEffect(() => {
    const abortController = new AbortController();
    setFuelLoadStatus("loading");

    const loadProducts = async () => {
      try {
        const response = await fetch("/api/products?archivedFavorites=true", {
          headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : undefined,
          cache: "no-store",
          signal: abortController.signal,
        });

        const data = (await response.json().catch(() => null)) as unknown;

        if (!response.ok) {
          const message = (data as { message?: string } | null)?.message ?? racePlannerCopy.sections.gels.loadError;
          throw new Error(message);
        }

        const parsed = productListSchema.safeParse(data);

        if (!parsed.success) {
          throw new Error(racePlannerCopy.sections.gels.loadError);
        }

        if (!abortController.signal.aborted) {
          const localProducts = readLocalProducts();
          const baseProducts = parsed.data.products.length > 0 ? parsed.data.products : defaultFuelProducts;
          setFuelProducts(mergeFuelProducts(baseProducts, localProducts));
          setLocalProductIds(localProducts.map((p) => p.id));
        }
      } catch (error) {
        if (abortController.signal.aborted) return;
        console.error("Unable to load fuel products", error);
        const localProducts = readLocalProducts();
        setFuelProducts(mergeFuelProducts(defaultFuelProducts, localProducts));
        setLocalProductIds(localProducts.map((p) => p.id));
      } finally {
        if (!abortController.signal.aborted) {
          setFuelLoadStatus("ready");
        }
      }
    };

    void loadProducts();

    return () => {
      abortController.abort();
    };
  }, [racePlannerCopy.sections.gels.loadError, session?.accessToken]);

  const handleLoadPlan = useCallback(
    (plan: SavedPlan, message: string = racePlannerCopy.account.messages.loadedPlan) => {
      const aidStations = resolveLoadedAidStations(
        sanitizeAidStations(plan.plannerValues.aidStations) ?? [],
        plan.plannerValues.raceDistanceKm,
        racePlannerCopy.defaults.finish,
        defaultValues.aidStations
      );
      const startSupplies = sanitizeSegmentPlan({ supplies: plan.plannerValues.startSupplies }).supplies ?? [];

      const mergedValues: FormValues = {
        ...defaultValues,
        ...plan.plannerValues,
        aidStations,
        startSupplies,
        finishPlan: plan.plannerValues.finishPlan ?? defaultValues.finishPlan,
        powderDoses: sanitizePowderDoses(plan.plannerValues.powderDoses),
      };

      form.reset(mergedValues);
      setElevationProfile(plan.elevationProfile);
      setPlanName(plan.name);
      setActivePlanId(plan.id);
      setAccountMessage(message);
      // Record baseline for unsaved-changes detection
      savedElevationRef.current = plan.elevationProfile;
      setSavedElevationGeneration((g) => g + 1);
    },
    [defaultValues, form, racePlannerCopy.account.messages.loadedPlan, racePlannerCopy.defaults.finish, setElevationProfile]
  );

  // Auto-load a plan created during onboarding (after email confirmation redirect)
  const hasAutoLoaded = useRef(false);
  useEffect(() => {
    if (hasAutoLoaded.current || savedPlans.length === 0) return;
    const pendingPlanId = typeof window !== "undefined" ? localStorage.getItem("trailplanner.pendingPlanId") : null;
    if (!pendingPlanId) return;
    const planToLoad = savedPlans.find((p) => p.id === pendingPlanId);
    if (!planToLoad) return;
    hasAutoLoaded.current = true;
    localStorage.removeItem("trailplanner.pendingPlanId");
    localStorage.removeItem('onboarding_plan_saved');
    sessionStorage.removeItem('onboarding_plan_saved');
    handleLoadPlan(planToLoad);
  }, [savedPlans, handleLoadPlan]);

  const handleSavePlan = useCallback(async (): Promise<SavedPlan | null> => {
    setAccountError(null);
    setAccountMessage(null);

    if (!session?.accessToken) {
      setAccountError(racePlannerCopy.account.errors.missingSession);
      return null;
    }

    if (!parsedValues.success) {
      setAccountError(racePlannerCopy.account.errors.saveFailed);
      return null;
    }

    const trimmedName = planName.trim() || racePlannerCopy.account.plans.defaultName;
    const existingPlanByName = savedPlans.find(
      (plan) => plan.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );

    // Block save if the name is already used by a DIFFERENT plan
    if (existingPlanByName && existingPlanByName.id !== activePlanId) {
      setAccountError(racePlannerCopy.account.errors.duplicateName);
      return null;
    }

    if (planLimitReached && !existingPlanByName) {
      setAccountError(premiumCopy.planLimitReached);
      requestPremiumUpgrade(premiumCopy.planLimitReached, "plans");
      return null;
    }

    setPlanStatus("saving");

    try {
      const sanitizedAidStations = dedupeAidStations(sanitizeAidStations(parsedValues.data.aidStations));
      const sanitizedFinishPlan = sanitizeSegmentPlan(parsedValues.data.finishPlan);

      const sanitizedSectionSegments = sanitizeSectionSegments(
        parsedValues.data.segments ?? parsedValues.data.sectionSegments
      );
      const plannerValues: FormValues = {
        ...parsedValues.data,
        aidStations: sanitizedAidStations,
        finishPlan: sanitizedFinishPlan,
        startSupplies: sanitizeSegmentPlan({ supplies: parsedValues.data.startSupplies }).supplies ?? [],
        segments: sanitizedSectionSegments,
        sectionSegments: sanitizedSectionSegments,
        powderDoses: sanitizePowderDoses(parsedValues.data.powderDoses),
      };

      const planIdToUpdate = existingPlanByName?.id ?? null;

      const payload = {
        name: trimmedName,
        plannerValues,
        elevationProfile: sanitizeElevationProfile(elevationProfile),
      };

      const response = await fetch("/api/plans", {
        method: planIdToUpdate ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify(
          planIdToUpdate
            ? {
                ...payload,
                id: planIdToUpdate,
              }
            : payload
        ),
      });

      const data = (await response.json().catch(() => null)) as {
        plan?: Record<string, unknown> | null;
        message?: string;
      };

      if (response.status === 402) {
        setAccountError(data?.message ?? premiumCopy.planLimitReached);
        requestPremiumUpgrade(data?.message ?? premiumCopy.planLimitReached, "plans");
        return null;
      }

      if (!response.ok || !data?.plan) {
        setAccountError(data?.message ?? racePlannerCopy.account.errors.saveFailed);
        return null;
      }

      const parsedPlan = mapSavedPlan(data.plan);
      let savedPlan: SavedPlan | null = null;

      if (parsedPlan) {
        setSavedPlans((previous) => [parsedPlan, ...previous.filter((plan) => plan.id !== parsedPlan.id)]);
        setPlanName(parsedPlan.name);
        setActivePlanId(parsedPlan.id);
        // Reset dirty state so unsaved-changes indicator clears
        form.reset(form.getValues());
        savedElevationRef.current = elevationProfile;
        setSavedElevationGeneration((g) => g + 1);
        savedPlan = parsedPlan;
        trackPlanPersisted({
          operation: planIdToUpdate ? "saved" : "created",
          source: "web_planner",
          aidStationCount: sanitizedAidStations.length,
          segmentCount: Object.values(sanitizedSectionSegments ?? {}).reduce(
            (count, segments) => count + segments.length,
            0
          ),
          hasRaceLink: Boolean(parsedPlan.catalogRaceId),
          hasElevationProfile: elevationProfile.length > 0,
          sourceRace: parsedPlan.catalogRaceId,
        });
      }

      setAccountMessage(racePlannerCopy.account.messages.savedPlan);
      return savedPlan;
    } catch (error) {
      console.error("Unable to save plan", error);
      setAccountError(racePlannerCopy.account.errors.saveFailed);
      return null;
    } finally {
      setPlanStatus("idle");
    }
  }, [
    activePlanId,
    elevationProfile,
    form,
    parsedValues,
    planLimitReached,
    planName,
    premiumCopy.planLimitReached,
    racePlannerCopy.account.errors.duplicateName,
    racePlannerCopy.account.errors.missingSession,
    racePlannerCopy.account.errors.saveFailed,
    racePlannerCopy.account.messages.savedPlan,
    racePlannerCopy.account.plans.defaultName,
    requestPremiumUpgrade,
    savedPlans,
    session?.accessToken,
  ]);

  const handleDeletePlan = useCallback(async (planId: string) => {
    setAccountError(null);
    setAccountMessage(null);

    if (!session?.accessToken) {
      setAccountError(racePlannerCopy.account.errors.missingSession);
      return;
    }

    setDeletingPlanId(planId);

    try {
      const response = await fetch("/api/plans", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ id: planId }),
      });

      const data = (await response.json().catch(() => null)) as { message?: string } | null;

      if (!response.ok) {
        setAccountError(data?.message ?? racePlannerCopy.account.errors.deleteFailed);
        return;
      }

      setSavedPlans((previous) => previous.filter((plan) => plan.id !== planId));
      setAccountMessage(racePlannerCopy.account.messages.deletedPlan);
    } catch (error) {
      console.error("Unable to delete plan", error);
      setAccountError(racePlannerCopy.account.errors.deleteFailed);
    } finally {
      setDeletingPlanId(null);
      setActivePlanId((current) => (current === planId ? null : current));
    }
  }, [
    racePlannerCopy.account.errors.deleteFailed,
    racePlannerCopy.account.errors.missingSession,
    racePlannerCopy.account.messages.deletedPlan,
    session?.accessToken,
  ]);

  const handleRenamePlan = useCallback(async (plan: SavedPlan, nextName: string): Promise<boolean> => {
    const trimmedName = nextName.trim();
    setAccountError(null);
    setAccountMessage(null);

    if (!session?.accessToken) {
      setAccountError(racePlannerCopy.account.errors.missingSession);
      return false;
    }

    if (!trimmedName) return false;

    const duplicate = savedPlans.some(
      (savedPlan) => savedPlan.id !== plan.id && savedPlan.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setAccountError(racePlannerCopy.account.errors.duplicateName);
      return false;
    }

    setPlanStatus("saving");
    try {
      const response = await fetch("/api/plans", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          id: plan.id,
          name: trimmedName,
          plannerValues: plan.plannerValues,
          elevationProfile: plan.elevationProfile,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        plan?: Record<string, unknown> | null;
        message?: string;
      } | null;

      if (!response.ok || !data?.plan) {
        setAccountError(data?.message ?? racePlannerCopy.account.errors.saveFailed);
        return false;
      }

      const renamedPlan = mapSavedPlan(data.plan);
      if (!renamedPlan) {
        setAccountError(racePlannerCopy.account.errors.saveFailed);
        return false;
      }

      setSavedPlans((previous) => previous.map((savedPlan) => (savedPlan.id === renamedPlan.id ? renamedPlan : savedPlan)));
      if (activePlanId === renamedPlan.id) setPlanName(renamedPlan.name);
      setAccountMessage(racePlannerCopy.account.messages.savedPlan);
      return true;
    } catch (error) {
      console.error("Unable to rename plan", error);
      setAccountError(racePlannerCopy.account.errors.saveFailed);
      return false;
    } finally {
      setPlanStatus("idle");
    }
  }, [
    activePlanId,
    racePlannerCopy.account.errors.duplicateName,
    racePlannerCopy.account.errors.missingSession,
    racePlannerCopy.account.errors.saveFailed,
    racePlannerCopy.account.messages.savedPlan,
    savedPlans,
    session?.accessToken,
  ]);

  const handleRefreshPlans = useCallback(() => {
    if (session?.accessToken) {
      refreshSavedPlans(session.accessToken);
    }
  }, [refreshSavedPlans, session?.accessToken]);

  const handleCreateRace = useCallback(
    async (raceData: {
      name: string;
      distance_km: number;
      elevation_gain_m: number;
      elevation_loss_m?: number | null;
      location_text?: string | null;
      race_date?: string | null;
      aid_stations?: Array<{ name: string; distanceKm: number; waterRefill?: boolean }>;
      gpx_content?: string | null;
    }): Promise<Race | null> => {
      if (!session?.accessToken) return null;
      try {
        const response = await fetch("/api/races", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify(raceData),
        });
        const data = (await response.json().catch(() => null)) as { race?: Record<string, unknown>; message?: string } | null;
        if (!response.ok || !data?.race) {
          setAccountError(data?.message ?? "Unable to create race.");
          return null;
        }
        const newRace = mapRace(data.race);
        if (newRace) {
          setRaces((prev) => [newRace, ...prev.filter((r) => r.id !== newRace.id)]);
        }
        return newRace;
      } catch (error) {
        console.error("Unable to create race", error);
        setAccountError("Unable to create race.");
        return null;
      }
    },
    [session?.accessToken]
  );

  const handleDeleteRace = useCallback(
    async (raceId: string): Promise<boolean> => {
      if (!session?.accessToken) return false;
      try {
        const response = await fetch(`/api/races/${raceId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { message?: string } | null;
          setAccountError(data?.message ?? "Unable to delete race.");
          return false;
        }
        setRaces((prev) => prev.filter((r) => r.id !== raceId));
        // Orphan associated plans in local state
        setSavedPlans((prev) =>
          prev.map((p) => (p.catalogRaceId === raceId ? { ...p, catalogRaceId: null, raceName: null } : p))
        );
        return true;
      } catch (error) {
        console.error("Unable to delete race", error);
        setAccountError("Unable to delete race.");
        return false;
      }
    },
    [session?.accessToken]
  );

  /**
   * Loads a catalog race into the local form only (no plan row is created). Used by visitors (free plan
   * preview opened from the quick estimate) and by the legacy guest planner. Resolves to `true` on success.
   */
  const loadCatalogRaceLocally = useCallback(async (
    raceId: string,
    options?: { elevationGainM?: number | null },
  ): Promise<boolean> => {
    setAccountError(null);
    setAccountMessage(null);
    setCatalogSubmissionId(raceId);
    try {
      // The catalog aid stations live in `race_aid_stations`, not in the GPX: load them like
      // `POST /api/plans/from-catalog` does for an account, so the preview shows the same ravitos as the estimate.
      // The course comes pre-parsed from the server (no coordinates): the raw GPX is only served when the
      // organizer allowed its download.
      const [courseResponse, aidStationsResponse] = await Promise.all([
        fetch(`/api/race-catalog/${raceId}/course`),
        fetch(`/api/race-catalog/${raceId}/aid-stations`).catch(() => null),
      ]);
      const course = courseResponse.ok
        ? ((await courseResponse.json().catch(() => null)) as { course?: CatalogCourse } | null)?.course ?? null
        : null;
      if (!course) {
        // 409: neither a GPX nor a distance and a D+ to start from.
        const { missingCourseData, createFailed } = racePlannerCopy.raceCatalog.errors;
        setAccountError(courseResponse.status === 409 ? missingCourseData : createFailed);
        return false;
      }
      const parsedGpx = catalogCourseToParsedGpx(course, racePlannerCopy.defaults.finish);
      const catalogAidStationRows: CatalogAidStationRow[] = aidStationsResponse?.ok
        ? (((await aidStationsResponse.json().catch(() => null)) as { aidStations?: CatalogAidStationRow[] } | null)?.aidStations ?? [])
        : [];

      const fallbackDistance = parsedGpx.distanceKm || defaultValues.raceDistanceKm;
      const catalogStations = mapCatalogAidStations(catalogAidStationRows, fallbackDistance);
      const fallbackStations =
        catalogStations.length > 0
          ? catalogStations
          : parsedGpx.aidStations.length > 0
            ? parsedGpx.aidStations
            : [{ name: racePlannerCopy.defaults.finish, distanceKm: Number(fallbackDistance.toFixed(1)) }];
      const elevationGain = resolvePreviewElevationGain(
        // Without a profile the published D+ comes with the course itself.
        options?.elevationGainM ?? (parsedGpx.elevationProfile.length > 1 ? null : course.elevationGainM),
        parsedGpx.elevationProfile,
        defaultValues.elevationGain,
      );

      if (parsedGpx.plannerValues) {
        const plannerAidStations = sanitizeAidStations(parsedGpx.plannerValues.aidStations);
        const mergedAidStations =
          catalogStations.length > 0 ? catalogStations : plannerAidStations.length > 0 ? plannerAidStations : fallbackStations;
        form.reset(
          {
            ...defaultValues,
            ...parsedGpx.plannerValues,
            raceDistanceKm: parsedGpx.plannerValues.raceDistanceKm ?? fallbackDistance,
            elevationGain: parsedGpx.plannerValues.elevationGain ?? elevationGain,
            aidStations: mergedAidStations,
            finishPlan: parsedGpx.plannerValues.finishPlan ?? defaultValues.finishPlan,
          },
          { keepDefaultValues: true }
        );
      } else {
        form.setValue("raceDistanceKm", Number(fallbackDistance.toFixed(1)));
        form.setValue("elevationGain", elevationGain);
        form.setValue("aidStations", fallbackStations);
      }

      setElevationProfile(parsedGpx.elevationProfile);
      setAccountMessage(racePlannerCopy.raceCatalog.messages.guestLoaded);
      setIsRaceCatalogOpen(false);
      return true;
    } catch (error) {
      console.error("Unable to load catalog race for guest", error);
      setAccountError(racePlannerCopy.raceCatalog.errors.createFailed);
      return false;
    } finally {
      setCatalogSubmissionId(null);
    }
  }, [defaultValues, form, racePlannerCopy, setCatalogSubmissionId, setElevationProfile, setIsRaceCatalogOpen]);

  /**
   * Resolves to the id of a plan newly created for an account, `null` otherwise: the runner's existing plan for
   * that race reopened (the route answers without `created`), a guest local load, a plan limit or a failure.
   */
  const handleUseCatalogRace = useCallback(async (raceId: string): Promise<string | null> => {
    setAccountError(null);
    setAccountMessage(null);

    // Guest flow: fetch GPX and load locally without saving to DB
    if (!session?.accessToken) {
      await loadCatalogRaceLocally(raceId);
      return null;
    }

    setCatalogSubmissionId(raceId);

    try {
      const response = await fetch("/api/plans/from-catalog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ catalogRaceId: raceId }),
      });

      const data = (await response.json().catch(() => null)) as {
        plan?: Record<string, unknown>;
        created?: boolean;
        message?: string;
      } | null;

      if (response.status === 402) {
        const message = data?.message ?? premiumCopy.planLimitReached;
        setAccountError(message);
        requestPremiumUpgrade(message, "plans");
        return null;
      }

      if (!response.ok || !data?.plan) {
        setAccountError(
          response.status === 409
            ? racePlannerCopy.raceCatalog.errors.missingCourseData
            : data?.message ?? racePlannerCopy.raceCatalog.errors.createFailed
        );
        return null;
      }

      const parsedPlan = mapSavedPlan(data.plan);

      if (!parsedPlan) {
        setAccountError(racePlannerCopy.raceCatalog.errors.createFailed);
        return null;
      }

      setSavedPlans((previous) => [parsedPlan, ...previous.filter((plan) => plan.id !== parsedPlan.id)]);
      setPlanName(parsedPlan.name);
      setActivePlanId(parsedPlan.id);
      handleLoadPlan(parsedPlan, racePlannerCopy.raceCatalog.messages.created);
      trackPlanPersisted({
        operation: "created",
        source: "web_catalog",
        aidStationCount: parsedPlan.plannerValues.aidStations?.length ?? 0,
        segmentCount: Object.values(
          parsedPlan.plannerValues.segments ?? parsedPlan.plannerValues.sectionSegments ?? {}
        ).reduce((count, segments) => count + segments.length, 0),
        hasRaceLink: Boolean(parsedPlan.catalogRaceId),
        hasElevationProfile: parsedPlan.elevationProfile.length > 0,
        sourceRace: parsedPlan.catalogRaceId,
      });
      setIsRaceCatalogOpen(false);
      return data.created === true ? parsedPlan.id : null;
    } catch (error) {
      console.error("Unable to create plan from catalog", error);
      setAccountError(racePlannerCopy.raceCatalog.errors.createFailed);
      return null;
    } finally {
      setCatalogSubmissionId(null);
    }
  }, [
    handleLoadPlan,
    loadCatalogRaceLocally,
    premiumCopy.planLimitReached,
    racePlannerCopy,
    requestPremiumUpgrade,
    session?.accessToken,
    setCatalogSubmissionId,
    setIsRaceCatalogOpen,
  ]);

  // True when the current planner state diverges from the latest saved/loaded baseline.
  const hasUnsavedChanges = useMemo(() => {
    if (form.formState.isDirty) return true;
    const saved = savedElevationRef.current;
    if (elevationProfile.length !== saved.length) return true;
    if (elevationProfile.length === 0) return false;
    return (
      elevationProfile[0].distanceKm !== saved[0]?.distanceKm ||
      elevationProfile[elevationProfile.length - 1].elevationM !== saved[saved.length - 1]?.elevationM
    );
    // savedElevationGeneration is intentionally included to re-run after save/load resets the baseline
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elevationProfile, form.formState.isDirty, savedElevationGeneration]);

  return {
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
  };
};
