import { buildElevationSpread, estimateEvenLegSeconds } from "@trailplanner/shared";

import { defaultFuelProducts } from "../../../../lib/default-products";
import { estimateEffortDurationMinutes, estimateEffortDurationSeconds, minutesPerKm } from "./pacing";
import type { AidStation, ElevationPoint, FormValues, Segment } from "../types";

export function adjustedSegmentMinutes(baseMinutesPerKm: number, segmentKm: number) {
  if (segmentKm === 0) return 0;

  return segmentKm * baseMinutesPerKm;
}

export function buildSegments(
  values: FormValues,
  startLabel: string,
  finishLabel: string,
  elevationProfile: ElevationPoint[]
): Segment[] {
  const normalizeCheckpointName = (name: string) => name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  const finishNames = new Set([normalizeCheckpointName(finishLabel), "arrivee", "finish"]);
  const gelCarbs = defaultFuelProducts[0]?.carbsGrams ?? 25;
  const minPerKm = minutesPerKm(values) ?? 0;
  const sortedElevationProfile = [...elevationProfile].sort((a, b) => a.distanceKm - b.distanceKm);
  const trackDistanceKm = Math.max(values.raceDistanceKm, sortedElevationProfile.at(-1)?.distanceKm ?? 0);
  const getElevationAtDistance = (distanceKm: number) => {
    if (sortedElevationProfile.length === 0) return 0;
    const clamped = Math.min(Math.max(distanceKm, 0), trackDistanceKm);
    const nextIndex = sortedElevationProfile.findIndex((point) => point.distanceKm >= clamped);
    if (nextIndex <= 0) return sortedElevationProfile[0].elevationM;
    const prevPoint = sortedElevationProfile[nextIndex - 1];
    const nextPoint = sortedElevationProfile[nextIndex] ?? prevPoint;
    const ratio =
      nextPoint.distanceKm === prevPoint.distanceKm
        ? 0
        : (clamped - prevPoint.distanceKm) / (nextPoint.distanceKm - prevPoint.distanceKm);
    return prevPoint.elevationM + (nextPoint.elevationM - prevPoint.elevationM) * ratio;
  };
  // Race without GPX: D+ and D- are spread over the distance, like the public quick estimate and the mobile plan.
  const elevationSpread =
    sortedElevationProfile.length === 0 ? buildElevationSpread(values.raceDistanceKm, values.elevationGain) : null;
  const getElevationDelta = (startKm: number, endKm: number) => {
    if (elevationSpread) {
      const distanceKm = Math.abs(endKm - startKm);
      return { gain: distanceKm * elevationSpread.gainPerKm, loss: distanceKm * elevationSpread.lossPerKm };
    }
    const start = Math.min(startKm, endKm);
    const end = Math.max(startKm, endKm);
    const points = [
      { distanceKm: start, elevationM: getElevationAtDistance(start) },
      ...sortedElevationProfile.filter((point) => point.distanceKm > start && point.distanceKm < end),
      { distanceKm: end, elevationM: getElevationAtDistance(end) },
    ].sort((a, b) => a.distanceKm - b.distanceKm);
    return points.slice(1).reduce(
      (acc, point, index) => {
        const delta = point.elevationM - points[index].elevationM;
        if (delta >= 0) {
          acc.gain += delta;
        } else {
          acc.loss += Math.abs(delta);
        }
        return acc;
      },
      { gain: 0, loss: 0 }
    );
  };
  const roundElevationDelta = (startKm: number, endKm: number, delta: { gain: number; loss: number }) => {
    if (!elevationSpread) return { elevationGainM: Math.round(delta.gain), elevationLossM: Math.round(delta.loss) };
    // Rounded on the cumulated value, so the sections add up to the race D+ exactly.
    const roundBetween = (perKm: number) => Math.round(perKm * endKm) - Math.round(perKm * startKm);
    return {
      elevationGainM: roundBetween(elevationSpread.gainPerKm),
      elevationLossM: roundBetween(elevationSpread.lossPerKm),
    };
  };
  const stationsWithIndex: (AidStation & { originalIndex?: number; kind: "aid" | "finish" })[] = values.aidStations
    .map((station, index) => ({
      ...station,
      originalIndex: index,
      kind: "aid" as const,
      waterRefill: station.waterRefill !== false,
      solidRefill: station.solidRefill !== false,
      assistanceAllowed: station.assistanceAllowed !== false,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const rawCheckpoints: (AidStation & {
    originalIndex?: number;
    kind: "start" | "aid" | "finish";
    waterRefill?: boolean;
    solidRefill?: boolean;
    assistanceAllowed?: boolean;
  })[] = [
    { name: startLabel, distanceKm: 0, kind: "start" as const, waterRefill: true, solidRefill: true, assistanceAllowed: true },
    ...stationsWithIndex.filter((station) => {
      if (station.distanceKm >= values.raceDistanceKm) return false;
      const normalizedName = normalizeCheckpointName(station.name);
      return !Array.from(finishNames).some((finishName) => normalizedName === finishName || normalizedName.startsWith(`${finishName} `));
    }),
    {
      name: finishLabel,
      distanceKm: values.raceDistanceKm,
      originalIndex: undefined,
      kind: "finish",
      waterRefill: true,
      solidRefill: false,
      assistanceAllowed: false,
      ...(values.finishPlan ?? {}),
    },
  ];

  const checkpoints = rawCheckpoints.reduce<typeof rawCheckpoints>((valid, checkpoint) => {
    const previous = valid.at(-1);
    if (previous && checkpoint.distanceKm <= previous.distanceKm) return valid;
    valid.push(checkpoint);
    return valid;
  }, []);

  let elapsedMinutes = 0;
  const waterCapacityMl =
    typeof values.waterBagLiters === "number" && Number.isFinite(values.waterBagLiters)
      ? Math.max(0, values.waterBagLiters * 1000)
      : null;
  let availableWaterMl = waterCapacityMl ?? 0;

  const segments: Segment[] = checkpoints.slice(1).map((station, index) => {
    const previous = checkpoints[index];
    const elevationDelta = getElevationDelta(previous.distanceKm, station.distanceKm);
    const segmentKm = Math.max(0, station.distanceKm - previous.distanceKm);
    const effort = {
      distKm: segmentKm,
      dPlus: elevationDelta.gain,
      dMinus: elevationDelta.loss,
      elapsedBeforeSeconds: elapsedMinutes * 60,
    };
    const estimatedSegmentMinutes = elevationSpread
      ? estimateEvenLegSeconds(effort, (step) =>
          estimateEffortDurationSeconds(minPerKm * 60, { ...step, fatigueLevel: values.fatigueLevel })
        ) / 60
      : estimateEffortDurationMinutes(minPerKm, { ...effort, fatigueLevel: values.fatigueLevel });
    const paceAdjustmentMinutesPerKm =
      typeof station.paceAdjustmentMinutesPerKm === "number" && Number.isFinite(station.paceAdjustmentMinutesPerKm)
        ? station.paceAdjustmentMinutesPerKm
        : undefined;
    const adjustedSegmentDurationMinutes =
      paceAdjustmentMinutesPerKm !== undefined
        ? Math.max(0, estimatedSegmentMinutes + segmentKm * paceAdjustmentMinutesPerKm)
        : estimatedSegmentMinutes;
    const overrideMinutes =
      typeof station.segmentMinutesOverride === "number" && station.segmentMinutesOverride >= 0
        ? station.segmentMinutesOverride
        : undefined;
    const segmentMinutes = overrideMinutes ?? adjustedSegmentDurationMinutes;
    elapsedMinutes += segmentMinutes;
    const pauseMinutes =
      typeof station.pauseMinutes === "number" && Number.isFinite(station.pauseMinutes) && station.pauseMinutes >= 0
        ? station.pauseMinutes
        : 0;
    const etaMinutes = elapsedMinutes;
    elapsedMinutes += pauseMinutes;
    const targetFuelGrams = (segmentMinutes / 60) * values.targetIntakePerHour;
    const targetWaterMl = (segmentMinutes / 60) * values.waterIntakePerHour;
    const targetSodiumMg = (segmentMinutes / 60) * values.sodiumIntakePerHour;
    const gelsPlanned = Math.max(0, Math.round((station.gelsPlanned ?? targetFuelGrams / gelCarbs) * 10) / 10);
    const recommendedGels = Math.max(0, targetFuelGrams / gelCarbs);
    const plannedFuelGrams = gelsPlanned * gelCarbs;
    const plannedSodiumMg = targetSodiumMg;
    const segmentWaterAvailable = Math.max(0, availableWaterMl);
    const remainingWater = segmentWaterAvailable - targetWaterMl;
    const waterShortfallMl = remainingWater < 0 ? Math.abs(remainingWater) : undefined;

    const segment: Segment = {
      checkpoint: station.name,
      from: previous.name,
      startDistanceKm: previous.distanceKm,
      distanceKm: station.distanceKm,
      segmentKm,
      etaMinutes,
      segmentMinutes,
      estimatedSegmentMinutes,
      paceAdjustmentMinutesPerKm,
      fuelGrams: targetFuelGrams,
      waterMl: targetWaterMl,
      sodiumMg: targetSodiumMg,
      plannedFuelGrams,
      plannedWaterMl: segmentWaterAvailable,
      plannedSodiumMg,
      targetFuelGrams,
      targetWaterMl,
      targetSodiumMg,
      gelsPlanned,
      recommendedGels,
      plannedMinutesOverride: overrideMinutes,
      pauseMinutes,
      ...roundElevationDelta(previous.distanceKm, station.distanceKm, elevationDelta),
      pickupGels: station.pickupGels,
      supplies:
        station.assistanceAllowed === false
          ? station.supplies?.filter((supply) => supply.source === "organizer")
          : station.supplies,
      waterRefill: station.waterRefill !== false,
      solidRefill: station.solidRefill !== false,
      assistanceAllowed: station.kind === "start" ? true : station.assistanceAllowed !== false,
      ...(station.sourceAidStationId ? { sourceAidStationId: station.sourceAidStationId } : {}),
      ...(station.maxStopMinutes ? { maxStopMinutes: station.maxStopMinutes } : {}),
      aidStationIndex: station.kind === "aid" ? station.originalIndex : undefined,
      isFinish: station.kind === "finish",
      waterCapacityMl: waterCapacityMl ?? undefined,
      waterShortfallMl,
    };

    availableWaterMl = Math.max(0, remainingWater);

    const canRefillAtArrival = station.kind === "finish" ? true : station.waterRefill !== false;
    if (canRefillAtArrival && waterCapacityMl !== null) {
      availableWaterMl = waterCapacityMl;
    }

    return segment;
  });

  return segments;
}
