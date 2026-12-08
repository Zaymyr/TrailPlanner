import { sanitizePowderDoses } from "@trailplanner/shared";

import { buildSectionKey } from "./section-segments";
import type { AidStation, ElevationPoint, FormValues, SectionSegment, SegmentPlan, StationSupply } from "../types";

export function sanitizeSegmentPlan(plan?: unknown): SegmentPlan {
  if (!plan || typeof plan !== "object") return {};

  const segmentPlan = plan as Partial<SegmentPlan>;

  const toNonNegativeNumber = (value?: unknown) =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
  const toFiniteNumber = (value?: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

  const segmentMinutesOverride = toNonNegativeNumber(segmentPlan.segmentMinutesOverride);
  const paceAdjustmentMinutesPerKm = toFiniteNumber(segmentPlan.paceAdjustmentMinutesPerKm);
  const pauseMinutes = toNonNegativeNumber(segmentPlan.pauseMinutes);
  const gelsPlanned = toNonNegativeNumber(segmentPlan.gelsPlanned);
  const pickupGels = toNonNegativeNumber(segmentPlan.pickupGels);
  const supplies: StationSupply[] = Array.isArray(segmentPlan.supplies)
    ? segmentPlan.supplies
        .map((supply) => {
          const productId = typeof supply?.productId === "string" ? supply.productId : null;
          const quantity = toNonNegativeNumber(supply?.quantity);
          if (!productId || quantity === undefined) return null;
          const source = supply.source === "organizer" || supply.source === "runner" ? supply.source : undefined;
          return { productId, quantity, ...(source ? { source } : {}) };
        })
        .filter((supply): supply is StationSupply => Boolean(supply))
    : [];

  return {
    ...(segmentMinutesOverride !== undefined ? { segmentMinutesOverride } : {}),
    ...(paceAdjustmentMinutesPerKm !== undefined ? { paceAdjustmentMinutesPerKm } : {}),
    ...(pauseMinutes !== undefined ? { pauseMinutes } : {}),
    ...(gelsPlanned !== undefined ? { gelsPlanned } : {}),
    ...(pickupGels !== undefined ? { pickupGels } : {}),
    ...(supplies.length ? { supplies } : {}),
  };
}

export function sanitizeSectionSegments(sectionSegments?: unknown): Record<string, SectionSegment[]> | undefined {
  if (!sectionSegments || typeof sectionSegments !== "object") return undefined;

  const sanitizedEntries = Object.entries(sectionSegments as Record<string, unknown>)
    .map(([key, segments]) => {
      if (!Array.isArray(segments)) return null;

      const sanitizedSegments = segments
        .map((segment) => {
          if (!segment || typeof segment !== "object") return null;
          const segmentKm =
            typeof segment.segmentKm === "number" && Number.isFinite(segment.segmentKm) && segment.segmentKm >= 0
              ? segment.segmentKm
              : null;
          if (segmentKm === null) return null;

          const label = typeof segment.label === "string" ? segment.label : undefined;
          const plan = sanitizeSegmentPlan(segment);

          return {
            segmentKm,
            ...(label ? { label } : {}),
            ...plan,
          };
        })
        .filter((segment): segment is SectionSegment => Boolean(segment));

      if (sanitizedSegments.length === 0) return null;

      return [key, sanitizedSegments] as const;
    })
    .filter((entry): entry is readonly [string, SectionSegment[]] => Boolean(entry));

  if (sanitizedEntries.length === 0) return undefined;

  return Object.fromEntries(sanitizedEntries);
}

export function buildImplicitSectionSegments(
  raceDistanceKm: number | undefined,
  aidStations: AidStation[]
): Record<string, SectionSegment[]> | undefined {
  if (!raceDistanceKm || !Number.isFinite(raceDistanceKm) || raceDistanceKm <= 0) return undefined;

  const checkpoints = [
    0,
    ...aidStations
      .map((station) => station.distanceKm)
      .filter((distanceKm) => Number.isFinite(distanceKm) && distanceKm > 0 && distanceKm < raceDistanceKm)
      .sort((a, b) => a - b),
    raceDistanceKm,
  ];

  const sectionSegments = checkpoints.slice(1).reduce<Record<string, SectionSegment[]>>((acc, distance, index) => {
    const start = checkpoints[index] ?? 0;
    const segmentKm = Math.max(0, distance - start);
    acc[buildSectionKey(index)] = [{ segmentKm }];
    return acc;
  }, {});

  return Object.keys(sectionSegments).length > 0 ? sectionSegments : undefined;
}

export function sanitizeAidStations(
  stations?: {
    name?: string;
    distanceKm?: number;
    sourceAidStationId?: string;
    waterRefill?: boolean;
    solidRefill?: boolean;
    assistanceAllowed?: boolean;
    pauseMinutes?: number;
    supplies?: Array<{ productId?: string; quantity?: number; source?: "runner" | "organizer" }>;
  }[]
): AidStation[] {
  if (!stations?.length) return [];

  const sanitized: AidStation[] = [];

  stations.forEach((station) => {
    if (typeof station?.name !== "string" || typeof station?.distanceKm !== "number") return;

    const plan = sanitizeSegmentPlan(station);
    const supplies =
      station.assistanceAllowed === false
        ? plan.supplies?.filter((supply) => supply.source === "organizer")
        : plan.supplies;

    sanitized.push({
      name: station.name,
      distanceKm: station.distanceKm,
      ...(typeof station.sourceAidStationId === "string" ? { sourceAidStationId: station.sourceAidStationId } : {}),
      waterRefill: station.waterRefill !== false,
      solidRefill: station.solidRefill !== false,
      assistanceAllowed: station.assistanceAllowed !== false,
      ...plan,
      ...(supplies?.length ? { supplies } : {}),
      ...(station.assistanceAllowed === false && !supplies?.length ? { supplies: [] } : {}),
    });
  });

  return sanitized;
}

export function dedupeAidStations(stations: AidStation[]): AidStation[] {
  return stations
    .filter(
      (station, index, self) =>
        index ===
        self.findIndex((s) => s.name === station.name && Math.abs(s.distanceKm - station.distanceKm) < 0.01)
    )
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Aid stations a saved plan opens with. A real course without ravitos (catalog race without stations, plan
 * created in the app) keeps only its finish, like a GPX import, so no ravito is invented on it; the planner
 * defaults only stand in for a plan without a course distance.
 */
export function resolveLoadedAidStations(
  storedStations: AidStation[],
  raceDistanceKm: number | undefined,
  finishName: string,
  defaultStations: AidStation[]
): AidStation[] {
  if (storedStations.length > 0) return dedupeAidStations(storedStations);
  if (typeof raceDistanceKm === "number" && Number.isFinite(raceDistanceKm) && raceDistanceKm > 0) {
    return [{ name: finishName, distanceKm: Number(raceDistanceKm.toFixed(1)) }];
  }
  return defaultStations;
}

export function sanitizePlannerValues(values?: Partial<FormValues>): Partial<FormValues> | undefined {
  if (!values) return undefined;

  const paceType = values.paceType === "speed" ? "speed" : "pace";
  const aidStations = sanitizeAidStations(values.aidStations);
  const finishPlan = sanitizeSegmentPlan(values.finishPlan);
  const startSupplies = sanitizeSegmentPlan({ supplies: values.startSupplies }).supplies;
  const sectionSegments =
    sanitizeSectionSegments(values.segments ?? values.sectionSegments) ??
    buildImplicitSectionSegments(values.raceDistanceKm, aidStations);
  const waterBagLiters =
    typeof values.waterBagLiters === "number" && Number.isFinite(values.waterBagLiters) && values.waterBagLiters >= 0
      ? values.waterBagLiters
      : undefined;
  const fatigueLevel =
    typeof values.fatigueLevel === "number" && Number.isFinite(values.fatigueLevel)
      ? Math.min(1, Math.max(0, values.fatigueLevel))
      : undefined;

  return {
    ...values,
    paceType,
    fatigueLevel,
    waterBagLiters,
    startSupplies,
    aidStations,
    finishPlan,
    segments: sectionSegments,
    sectionSegments,
    powderDoses: sanitizePowderDoses(values.powderDoses),
  };
}

export function sanitizeElevationProfile(profile?: ElevationPoint[]): ElevationPoint[] {
  if (!profile?.length) return [];

  return profile
    .map((point) => {
      const distanceKm = Number(point.distanceKm);
      const elevationM = Number(point.elevationM);
      if (!Number.isFinite(distanceKm) || !Number.isFinite(elevationM)) return null;

      const lat = typeof point.lat === "number" && Number.isFinite(point.lat) ? point.lat : undefined;
      const lon = typeof point.lon === "number" && Number.isFinite(point.lon) ? point.lon : undefined;

      return {
        distanceKm,
        elevationM,
        ...(lat !== undefined ? { lat } : {}),
        ...(lon !== undefined ? { lon } : {}),
      };
    })
    .filter((point): point is ElevationPoint => Boolean(point));
}
