import type { RaceDayClock } from "./racebook-cutoffs";

export type SupporterGuideLocation = {
  label: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  mapsUrl: string | null;
};

/** Structured parking published by the organizer (`access.parkings[]`). */
export type SupporterGuideParking = {
  id: string;
  name: string;
  location: { label: string | null; googleMapsUrl: string | null };
  capacity: number | null;
  paid: boolean | null;
  note: string | null;
};

/** Structured shuttle line published by the organizer (`access.shuttleLines[]`); days are YYYY-MM-DD. */
export type SupporterGuideShuttleLine = {
  id: string;
  from: { label: string | null; googleMapsUrl: string | null };
  to: { label: string | null; googleMapsUrl: string | null };
  days: string[];
  startTime: string | null;
  endTime: string | null;
  frequencyMinutes: number | null;
  bookingUrl: string | null;
  free: boolean | null;
  note: string | null;
};

export type SupporterGuideFormat = {
  raceId: string;
  name: string;
  date: string | null;
  distanceKm: number;
  startTime: string | null;
  finishCutoffTime: string | null;
  /** Finish cutoff resolved from the official departure (multi-day aware). */
  finishCutoff?: RaceDayClock | null;
  /** Expected first arrivals (start + organizer's estimated winning time). */
  estimatedWinners?: { men: RaceDayClock | null; women: RaceDayClock | null };
  elevationGainM?: number | null;
  startWaves: Array<{ id: string; name: string; time: string }>;
  awards: Array<{ id: string; label: string; time: string; location: string | null }>;
  supporterPoints: Array<{ id: string; name: string; km: number; encouragementAllowed: boolean; assistanceAllowed: boolean; accessLabel: string | null; accessNote: string | null; latitude: number | null; longitude: number | null; mapsUrl: string | null; planUrl: string | null }>;
  aidStations: Array<{ id: string; name: string; km: number; assistanceAllowed: boolean; supportersAccess: 'allowed' | 'restricted' | 'forbidden' | null; maxStopMinutes: number | null; amenities: string[]; cutoffTime: string | null; cutoff?: RaceDayClock | null; waterAvailable?: boolean; solidAvailable?: boolean; isFinish?: boolean }>;
  /** Aid stations and supporter points grouped by place, in course order. */
  stops?: SupporterGuideStop[];
};

/**
 * One place on the supporter course line: an aid station and/or supporter
 * point(s) sharing the same normalized name within 2 km are merged so a place
 * appears once with all its roles.
 */
export type SupporterGuideStop = {
  id: string;
  /** Start and finish of the course line (with times and directions); absent for ordinary places. */
  endpoint?: "start" | "finish" | null;
  /** Start: one time per wave; label only when there are several waves (SAS). */
  startTimes?: Array<{ label: string | null; time: string }>;
  /** Finish: expected first arrivals. */
  expectedArrivals?: { men: RaceDayClock | null; women: RaceDayClock | null };
  address?: string | null;
  name: string;
  km: number;
  /** Set when merged rows sit at different kilometres (e.g. ravito km 43, cheering km 45). */
  kmMax: number | null;
  aidStation: boolean;
  isFinish: boolean;
  encouragementAllowed: boolean;
  assistanceAllowed: boolean;
  supportersAccess: 'allowed' | 'restricted' | 'forbidden' | null;
  maxStopMinutes: number | null;
  services: { water: boolean; food: boolean; runnerAssistance: boolean; amenities: string[] };
  cutoff: RaceDayClock | null;
  accessLabel: string | null;
  accessNote: string | null;
  latitude: number | null;
  longitude: number | null;
  mapsUrl: string | null;
  planUrl: string | null;
};

/** One dated entry of the edition programme, already sorted by the server. */
export type SupporterGuideTimelineEntry = {
  id: string;
  raceId: string;
  raceName: string;
  kind: "start" | "finish_cutoff" | "awards" | "arrival_estimate" | "animation";
  date: string | null;
  time: string;
  /** Start wave name or award category; null for a single common start. */
  label: string | null;
  location: string | null;
  /** Directions to the start area (start entries only). */
  mapsUrl?: string | null;
  /** arrival_estimate: first man or first woman. */
  audience?: "men" | "women" | null;
  /** animation: event-wide entry (raceId and raceName are empty), shown whatever races are followed. */
  eventWide?: boolean;
  /** animation: optional end time and type. */
  endTime?: string | null;
  animationType?: "animation" | "concert" | "kids_race" | "briefing" | "village" | "podium" | "other";
  /** animation: organizer free text (price, booking...). Optional so payloads cached before it existed stay valid. */
  description?: string | null;
};

export type SupporterGuideService = {
  id: string;
  type: 'restaurant' | 'accommodation' | 'recovery' | 'other';
  name: string;
  description: string | null;
  location: SupporterGuideLocation;
  websiteUrl: string | null;
  phone: string | null;
};

export type SupporterGuidePayload = {
  schemaVersion: 1;
  edition: { id: string; eventId: string; name: string; location: string | null; startDate: string | null; endDate: string | null; imageUrl: string | null };
  formats: SupporterGuideFormat[];
  /** Starts, finish cutoffs and podiums of every format, grouped-ready (date, then time). */
  timeline?: SupporterGuideTimelineEntry[];
  onSiteServices: SupporterGuideService[];
  stayServices: SupporterGuideService[];
  lodgingPartner: null | { mode: 'affiliate' | 'partner'; name: string; logoUrl: string | null; headline: string | null; clickUrl: string | null };
  practical: {
    access: Array<{ raceId: string; raceName: string; start: SupporterGuideLocation; finish: SupporterGuideLocation; parking: string | null; shuttles: string | null; shuttleSchedule: string | null; roadRestrictions: string | null; mapUrl: string | null; note?: string | null; parkings?: SupporterGuideParking[]; shuttleLines?: SupporterGuideShuttleLine[] }>;
    thirdPartyBibPickup: Array<{ raceId: string; raceName: string; allowed: boolean; conditions: string | null }>;
    emergencyPhone: string | null;
    links: Array<{ kind: 'official' | 'instagram' | 'facebook'; url: string }>;
  };
  publicationIds: string[];
  publishedAt: string;
  organizerPreview: boolean;
};
