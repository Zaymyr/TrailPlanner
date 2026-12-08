import type { FuelProduct } from "../../../lib/product-types";

export type StationSupply = {
  productId: string;
  quantity: number;
  source?: "runner" | "organizer";
};

export type SegmentPlan = {
  segmentMinutesOverride?: number;
  paceAdjustmentMinutesPerKm?: number;
  pauseMinutes?: number;
  gelsPlanned?: number;
  pickupGels?: number;
  supplies?: StationSupply[];
};

export type SectionSegment = SegmentPlan & {
  segmentKm: number;
  label?: string;
};

export type AidStationNutritionItem = {
  fuelType: string;
  productId: string;
  productName: string;
  quantity: number;
  carbsG: number;
};

export type AidStation = {
  name: string;
  distanceKm: number;
  sourceAidStationId?: string;
  maxStopMinutes?: number;
  waterRefill?: boolean;
  solidRefill?: boolean;
  assistanceAllowed?: boolean;
  nutrition?: AidStationNutritionItem[];
} & SegmentPlan;

export type OrganizerAidStationProductSuggestion = {
  aidStationKey: string;
  sourceAidStationId?: string;
  aidStationName: string;
  distanceKm: number;
  notes?: string | null;
  orderIndex: number;
  product: FuelProduct;
};

export type FormValues = {
  raceDistanceKm: number;
  elevationGain: number;
  fatigueLevel: number;
  paceType: "pace" | "speed";
  paceMinutes: number;
  paceSeconds: number;
  speedKph: number;
  targetIntakePerHour: number;
  waterIntakePerHour: number;
  sodiumIntakePerHour: number;
  waterBagLiters: number;
  fuelTypes?: string[];
  startSupplies?: StationSupply[];
  aidStations: AidStation[];
  finishPlan?: SegmentPlan;
  segments?: Record<string, SectionSegment[]>;
  sectionSegments?: Record<string, SectionSegment[]>;
  organizerAidStationProducts?: Record<string, OrganizerAidStationProductSuggestion[]>;
  /** Grams of powder per unit, by product id (weight dosing of drink mixes / electrolytes). */
  powderDoses?: Record<string, number>;
};

export type Segment = {
  checkpoint: string;
  from: string;
  startDistanceKm: number;
  distanceKm: number;
  segmentKm: number;
  etaMinutes: number;
  segmentMinutes: number;
  estimatedSegmentMinutes: number;
  paceAdjustmentMinutesPerKm?: number;
  fuelGrams: number;
  waterMl: number;
  sodiumMg: number;
  plannedFuelGrams: number;
  plannedWaterMl: number;
  plannedSodiumMg: number;
  targetFuelGrams: number;
  targetWaterMl: number;
  targetSodiumMg: number;
  gelsPlanned: number;
  recommendedGels: number;
  plannedMinutesOverride?: number;
  pauseMinutes?: number;
  elevationGainM?: number;
  elevationLossM?: number;
  pickupGels?: number;
  supplies?: StationSupply[];
  waterCapacityMl?: number;
  waterShortfallMl?: number;
  waterRefill?: boolean;
  solidRefill?: boolean;
  assistanceAllowed?: boolean;
  sourceAidStationId?: string;
  maxStopMinutes?: number;
  aidStationIndex?: number;
  isFinish?: boolean;
};

export type ElevationPoint = { distanceKm: number; elevationM: number; lat?: number; lon?: number };
export type SpeedSample = { distanceKm: number; speedKph: number };
export type GelOption = { slug: string; name: string; carbs: number; sodium: number };

export type SavedPlan = {
  id: string;
  name: string;
  updatedAt: string;
  plannerValues: Partial<FormValues>;
  elevationProfile: ElevationPoint[];
  catalogRaceId: string | null;
  raceName?: string | null;
};

export type Race = {
  id: string;
  name: string;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM?: number | null;
  locationText?: string | null;
  isPublic: boolean;
  createdBy?: string | null;
  gpxStoragePath?: string | null;
};
