import { z } from "zod";

import {
  normalizeOrganizerClockValue,
  type organizerAidStationDetailsSchema,
  type organizerEventDetailsSchema,
  type organizerRaceDetailsSchema,
} from "./organizer-dashboard-details";

/**
 * Structured blocks an assisted import can propose (parkings, shuttle lines, bib pickup, runner
 * information, programme, emergency contact, equipment). One block is one reviewable unit: the
 * organizer accepts or keeps it as a whole. The shapes mirror the Organizer form
 * (`organizer-dashboard-details.ts`) minus what only the form can supply: geocoded coordinates and ids.
 *
 * Pure module (no `server-only`): shared by the import route, the legacy-text conversion and the
 * dashboard editors, so a block is mapped into `organizerDetails` in exactly one place.
 */

type OrganizerEventDetails = z.infer<typeof organizerEventDetailsSchema>;
type OrganizerRaceDetails = z.infer<typeof organizerRaceDetailsSchema>;
type OrganizerAidStationDetails = z.infer<typeof organizerAidStationDetailsSchema>;

const text = (max: number) => z.string().trim().min(1).max(max);
const nullableText = (max: number) => z.string().trim().max(max).nullable().transform((value) => value || null);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const httpUrl = z.string().trim().max(2_048).nullable().transform((value) => normalizeImportUrl(value));

/** Only http(s) links may reach a public livret: anything else (javascript:, data:, mailto:) is dropped. */
export function normalizeImportUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed) ? `https://${trimmed}` : null;
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

export function normalizeImportClock(value: string | null | undefined): string | null {
  const normalized = normalizeOrganizerClockValue(value?.replace(/\s+/g, "") ?? null);
  return normalized && /^([01]\d|2[0-3]):[0-5]\d$/.test(normalized) ? normalized : null;
}

export function normalizeImportDate(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === trimmed ? trimmed : null;
}

export const importEmergencyContactSchema = z.object({
  name: nullableText(120),
  phone: nullableText(40),
}).strict();

export const importEquipmentSchema = z.object({
  items: z.array(z.object({
    label: text(200),
    required: z.boolean(),
    cold: z.boolean(),
    heat: z.boolean(),
    note: nullableText(200),
  }).strict()).min(1).max(60),
}).strict();

export const IMPORT_BIB_DOCUMENT_KINDS = ["id_card", "registration_qr", "medical_certificate", "license_or_pps", "parental_authorization", "other"] as const;
export const IMPORT_THIRD_PARTY_DOCUMENT_KINDS = ["id_copy", "proxy_letter", "registration_qr", "other"] as const;

export const importBibPickupSchema = z.object({
  locations: z.array(z.object({
    place: text(200),
    address: nullableText(300),
    slots: z.array(z.object({ date: isoDate, startTime: clock, endTime: clock }).strict()).max(12),
  }).strict()).max(8),
  requiredDocumentKinds: z.array(z.enum(IMPORT_BIB_DOCUMENT_KINDS)).max(6),
  requiredDocumentsOther: nullableText(200),
  thirdPartyPickupAllowed: z.boolean().nullable(),
  thirdPartyDocumentKinds: z.array(z.enum(IMPORT_THIRD_PARTY_DOCUMENT_KINDS)).max(4),
  thirdPartyDocumentsOther: nullableText(200),
  equipmentCheck: z.boolean().nullable(),
  note: nullableText(300),
}).strict();

export const importParkingsSchema = z.object({
  items: z.array(z.object({
    name: text(120),
    address: nullableText(300),
    capacity: z.number().int().positive().max(100_000).nullable(),
    paid: z.boolean().nullable(),
    note: nullableText(200),
  }).strict()).min(1).max(12),
}).strict();

export const importShuttleLinesSchema = z.object({
  items: z.array(z.object({
    from: text(200),
    to: text(200),
    days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(10),
    startTime: clock,
    endTime: clock,
    frequencyMinutes: z.number().int().positive().max(1_440).nullable(),
    bookingUrl: httpUrl,
    free: z.boolean().nullable(),
    note: nullableText(200),
  }).strict()).min(1).max(12),
}).strict();

export const IMPORT_PROGRAMME_TYPES = ["animation", "concert", "kids_race", "briefing", "village", "podium", "other"] as const;

export const importProgrammeSchema = z.object({
  items: z.array(z.object({
    type: z.enum(IMPORT_PROGRAMME_TYPES),
    title: text(120),
    date: isoDate,
    startTime: clock,
    endTime: clock,
    location: nullableText(200),
    description: nullableText(400),
  }).strict()).min(1).max(40),
}).strict();

export const importRunnerInfoSchema = z.object({
  startArea: z.object({ address: nullableText(300), opensAt: clock, note: nullableText(200) }).strict(),
  briefing: z.object({
    date: isoDate,
    time: clock,
    location: nullableText(300),
    videoUrl: httpUrl,
    mandatory: z.boolean().nullable(),
    note: nullableText(200),
  }).strict(),
  rules: z.object({
    regulationUrl: httpUrl,
    polesAllowed: z.enum(["allowed", "partial", "forbidden"]).nullable(),
    cupRequired: z.boolean().nullable(),
    musicAllowed: z.boolean().nullable(),
    outsideAssistanceForbidden: z.boolean().nullable(),
    note: nullableText(200),
  }).strict(),
}).strict();

export const IMPORT_AID_STATION_TYPES = ["water", "solid", "assistance", "life_base", "other"] as const;

export const importAidStationDetailsSchema = z.object({
  stationType: z.enum(IMPORT_AID_STATION_TYPES).nullable(),
  cutoffTime: clock,
  cutoffDayOffset: z.number().int().min(0).max(6).nullable(),
  dropBagAvailable: z.boolean().nullable(),
  amenities: z.object({
    toilets: z.boolean().nullable(),
    shelter: z.boolean().nullable(),
    medical: z.boolean().nullable(),
    hotDrinks: z.boolean().nullable(),
    hotFood: z.boolean().nullable(),
  }).strict(),
  maxStopMinutes: z.number().int().positive().max(600).nullable(),
  supportersAccess: z.enum(["allowed", "restricted", "forbidden"]).nullable(),
  note: nullableText(200),
}).strict();

export const ORGANIZER_IMPORT_BLOCK_SCHEMAS = {
  emergencyContact: importEmergencyContactSchema,
  mandatoryEquipment: importEquipmentSchema,
  bibPickup: importBibPickupSchema,
  parkings: importParkingsSchema,
  shuttleLines: importShuttleLinesSchema,
  programme: importProgrammeSchema,
  runnerInfo: importRunnerInfoSchema,
} as const;

export type OrganizerImportBlockKind = keyof typeof ORGANIZER_IMPORT_BLOCK_SCHEMAS;
export const ORGANIZER_IMPORT_BLOCK_KINDS = Object.keys(ORGANIZER_IMPORT_BLOCK_SCHEMAS) as OrganizerImportBlockKind[];

export type OrganizerImportBlockData = {
  [Kind in OrganizerImportBlockKind]: z.infer<(typeof ORGANIZER_IMPORT_BLOCK_SCHEMAS)[Kind]>;
};

export type ImportAidStationDetails = z.infer<typeof importAidStationDetailsSchema>;

/** A block as it travels in a claim: validated data plus the lines the review shows. */
export const organizerImportBlockValueSchema = z.object({
  block: z.enum(ORGANIZER_IMPORT_BLOCK_KINDS as [OrganizerImportBlockKind, ...OrganizerImportBlockKind[]]),
  data: z.record(z.unknown()),
  lines: z.array(z.string().max(400)).max(80),
}).strict();

export type OrganizerImportBlockValue = z.infer<typeof organizerImportBlockValueSchema>;

export const isOrganizerImportBlockValue = (value: unknown): value is OrganizerImportBlockValue =>
  typeof value === "object" && value !== null && !Array.isArray(value) && "block" in value && "data" in value;

const yesNo = (value: boolean | null, yes: string, no: string) => (value === null ? null : value ? yes : no);
const joinParts = (parts: Array<string | null | undefined | false>, separator = " · ") =>
  parts.filter((part): part is string => typeof part === "string" && part.length > 0).join(separator);
const frenchDate = (value: string | null) => {
  if (!value) return null;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
};
const timeRange = (start: string | null, end: string | null) =>
  start && end ? `${start} – ${end}` : start ? `à partir de ${start}` : end ? `jusqu’à ${end}` : null;

const BIB_DOCUMENT_LABELS: Record<(typeof IMPORT_BIB_DOCUMENT_KINDS)[number], string> = {
  id_card: "pièce d’identité",
  registration_qr: "QR d’inscription",
  medical_certificate: "certificat médical",
  license_or_pps: "licence ou PPS",
  parental_authorization: "autorisation parentale",
  other: "autre",
};
const THIRD_PARTY_DOCUMENT_LABELS: Record<(typeof IMPORT_THIRD_PARTY_DOCUMENT_KINDS)[number], string> = {
  id_copy: "copie de la pièce d’identité",
  proxy_letter: "procuration",
  registration_qr: "QR d’inscription",
  other: "autre",
};
const PROGRAMME_TYPE_LABELS: Record<(typeof IMPORT_PROGRAMME_TYPES)[number], string> = {
  animation: "Animation",
  concert: "Concert",
  kids_race: "Course enfants",
  briefing: "Briefing",
  village: "Village",
  podium: "Podium",
  other: "Autre",
};
const AID_STATION_TYPE_LABELS: Record<(typeof IMPORT_AID_STATION_TYPES)[number], string> = {
  water: "eau",
  solid: "solide",
  assistance: "assistance",
  life_base: "base de vie",
  other: "autre",
};

/** Human-readable lines of one block, shown in the review next to the current value. */
export function describeOrganizerImportBlock<Kind extends OrganizerImportBlockKind>(
  kind: Kind,
  data: OrganizerImportBlockData[Kind]
): string[] {
  const lines: string[] = [];
  if (kind === "emergencyContact") {
    const contact = data as OrganizerImportBlockData["emergencyContact"];
    lines.push(joinParts([contact.name, contact.phone]));
  }
  if (kind === "mandatoryEquipment") {
    for (const item of (data as OrganizerImportBlockData["mandatoryEquipment"]).items) {
      lines.push(joinParts([
        item.label,
        item.required ? "obligatoire" : "conseillé",
        item.cold && "kit froid",
        item.heat && "kit chaleur",
        item.note,
      ]));
    }
  }
  if (kind === "bibPickup") {
    const bib = data as OrganizerImportBlockData["bibPickup"];
    for (const location of bib.locations) {
      lines.push(joinParts([location.place, location.address]));
      for (const slot of location.slots) {
        const label = joinParts([frenchDate(slot.date), timeRange(slot.startTime, slot.endTime)], " ");
        if (label) lines.push(`  ${label}`);
      }
    }
    if (bib.requiredDocumentKinds.length > 0) {
      lines.push(`Documents : ${bib.requiredDocumentKinds.map((kind_) => kind_ === "other" && bib.requiredDocumentsOther ? bib.requiredDocumentsOther : BIB_DOCUMENT_LABELS[kind_]).join(", ")}`);
    }
    const thirdParty = yesNo(bib.thirdPartyPickupAllowed, "Retrait par un tiers autorisé", "Retrait par un tiers interdit");
    if (thirdParty) {
      const documents = bib.thirdPartyDocumentKinds.map((kind_) => kind_ === "other" && bib.thirdPartyDocumentsOther ? bib.thirdPartyDocumentsOther : THIRD_PARTY_DOCUMENT_LABELS[kind_]);
      lines.push(documents.length > 0 ? `${thirdParty} (${documents.join(", ")})` : thirdParty);
    }
    const check = yesNo(bib.equipmentCheck, "Contrôle du matériel au retrait", "Pas de contrôle du matériel au retrait");
    if (check) lines.push(check);
    if (bib.note) lines.push(bib.note);
  }
  if (kind === "parkings") {
    for (const parking of (data as OrganizerImportBlockData["parkings"]).items) {
      lines.push(joinParts([
        parking.name,
        parking.address,
        parking.capacity ? `${parking.capacity} places` : null,
        yesNo(parking.paid, "payant", "gratuit"),
        parking.note,
      ]));
    }
  }
  if (kind === "shuttleLines") {
    for (const line of (data as OrganizerImportBlockData["shuttleLines"]).items) {
      lines.push(joinParts([
        `${line.from} → ${line.to}`,
        line.days.map(frenchDate).filter(Boolean).join(", ") || null,
        timeRange(line.startTime, line.endTime),
        line.frequencyMinutes ? `toutes les ${line.frequencyMinutes} min` : null,
        yesNo(line.free, "gratuite", "payante"),
        line.bookingUrl ? "réservation en ligne" : null,
        line.note,
      ]));
    }
  }
  if (kind === "programme") {
    for (const item of (data as OrganizerImportBlockData["programme"]).items) {
      lines.push(joinParts([
        joinParts([frenchDate(item.date), timeRange(item.startTime, item.endTime)], " "),
        `${PROGRAMME_TYPE_LABELS[item.type]} : ${item.title}`,
        item.location,
        item.description,
      ]));
    }
  }
  if (kind === "runnerInfo") {
    const info = data as OrganizerImportBlockData["runnerInfo"];
    const startArea = joinParts([info.startArea.address, info.startArea.opensAt ? `ouverture ${info.startArea.opensAt}` : null, info.startArea.note]);
    if (startArea) lines.push(`Zone de départ : ${startArea}`);
    const briefing = joinParts([
      joinParts([frenchDate(info.briefing.date), info.briefing.time], " "),
      info.briefing.location,
      yesNo(info.briefing.mandatory, "obligatoire", "facultatif"),
      info.briefing.videoUrl ? "vidéo en ligne" : null,
      info.briefing.note,
    ]);
    if (briefing) lines.push(`Briefing : ${briefing}`);
    const rules = joinParts([
      info.rules.polesAllowed === "allowed" ? "bâtons autorisés" : info.rules.polesAllowed === "partial" ? "bâtons autorisés sur une partie" : info.rules.polesAllowed === "forbidden" ? "bâtons interdits" : null,
      yesNo(info.rules.cupRequired, "gobelet personnel obligatoire", "gobelet personnel non exigé"),
      yesNo(info.rules.musicAllowed, "écouteurs autorisés", "écouteurs interdits"),
      yesNo(info.rules.outsideAssistanceForbidden, "assistance hors zones interdite", "assistance hors zones tolérée"),
      info.rules.regulationUrl ? "règlement en ligne" : null,
      info.rules.note,
    ]);
    if (rules) lines.push(`Règles : ${rules}`);
  }
  return lines.map((line) => line.trim().slice(0, 400)).filter(Boolean).slice(0, 80);
}

/** Validates raw data for a block kind and returns the claim value, or null when it is empty or invalid. */
export function buildOrganizerImportBlockValue(kind: OrganizerImportBlockKind, raw: unknown): OrganizerImportBlockValue | null {
  const parsed = ORGANIZER_IMPORT_BLOCK_SCHEMAS[kind].safeParse(raw);
  if (!parsed.success) return null;
  const lines = describeOrganizerImportBlock(kind, parsed.data as never);
  if (lines.length === 0) return null;
  return { block: kind, data: parsed.data as Record<string, unknown>, lines };
}

export function parseOrganizerImportBlockData<Kind extends OrganizerImportBlockKind>(
  kind: Kind,
  value: unknown
): OrganizerImportBlockData[Kind] | null {
  if (!isOrganizerImportBlockValue(value) || value.block !== kind) return null;
  const parsed = ORGANIZER_IMPORT_BLOCK_SCHEMAS[kind].safeParse(value.data);
  return parsed.success ? parsed.data as OrganizerImportBlockData[Kind] : null;
}

export function describeImportAidStationDetails(details: ImportAidStationDetails | null | undefined): string | null {
  if (!details) return null;
  const amenities = [
    details.amenities.toilets && "toilettes",
    details.amenities.shelter && "abri",
    details.amenities.medical && "poste médical",
    details.amenities.hotDrinks && "boissons chaudes",
    details.amenities.hotFood && "repas chaud",
  ].filter(Boolean).join(", ");
  return joinParts([
    // "eau" and "solide" already show as refills; only the kinds that add information are named.
    details.stationType === "life_base" || details.stationType === "assistance" ? AID_STATION_TYPE_LABELS[details.stationType] : null,
    details.cutoffTime ? `barrière ${details.cutoffTime}${details.cutoffDayOffset ? ` (J+${details.cutoffDayOffset})` : ""}` : null,
    details.dropBagAvailable ? "sac d’allègement" : null,
    amenities || null,
    details.maxStopMinutes ? `arrêt max ${details.maxStopMinutes} min` : null,
    details.supportersAccess === "allowed" ? "accompagnants autorisés" : details.supportersAccess === "restricted" ? "accès accompagnants restreint" : details.supportersAccess === "forbidden" ? "accompagnants interdits" : null,
    details.note,
  ]) || null;
}

const manualLocation = (label: string | null) => ({ label, lat: null, lng: null, googleMapsUrl: null, source: label ? "manual" as const : null });
const importId = (prefix: string, index: number) => `import-${prefix}-${index + 1}`;

type AccessDetails = OrganizerEventDetails["access"];
type BibPickupDetails = OrganizerEventDetails["bibPickup"];
type EquipmentDetails = OrganizerEventDetails["mandatoryEquipment"];
type RunnerInfoDetails = OrganizerRaceDetails["runnerInfo"];

/**
 * Block → form mappings. Each one returns a new details object and replaces only what the block
 * carries: geocoded coordinates, module switches and unrelated notes stay as they are.
 */
export const applyImportParkings = (access: AccessDetails, block: OrganizerImportBlockData["parkings"]): AccessDetails => ({
  ...access,
  parkings: block.items.map((parking, index) => ({
    id: importId("parking", index),
    name: parking.name,
    location: manualLocation(parking.address),
    capacity: parking.capacity,
    paid: parking.paid,
    note: parking.note,
  })),
});

export const applyImportShuttleLines = (access: AccessDetails, block: OrganizerImportBlockData["shuttleLines"]): AccessDetails => ({
  ...access,
  shuttleLines: block.items.map((line, index) => ({
    id: importId("shuttle", index),
    from: manualLocation(line.from),
    to: manualLocation(line.to),
    days: line.days,
    startTime: line.startTime,
    endTime: line.endTime,
    frequencyMinutes: line.frequencyMinutes,
    bookingUrl: line.bookingUrl,
    free: line.free,
    note: line.note,
  })),
});

export const applyImportBibPickup = (bibPickup: BibPickupDetails, block: OrganizerImportBlockData["bibPickup"]): BibPickupDetails => ({
  ...bibPickup,
  ...(block.locations.length > 0
    ? {
        locations: block.locations.map((location) => ({
          location: location.place,
          locationDetails: manualLocation(location.address ?? location.place),
          slots: location.slots.map((slot) => ({ date: slot.date, startTime: slot.startTime, endTime: slot.endTime })),
        })),
      }
    : {}),
  ...(block.requiredDocumentKinds.length > 0
    ? { requiredDocumentKinds: block.requiredDocumentKinds, requiredDocumentsOther: block.requiredDocumentsOther }
    : {}),
  ...(block.thirdPartyPickupAllowed !== null
    ? {
        thirdPartyPickupAllowed: block.thirdPartyPickupAllowed,
        thirdPartyDocumentKinds: block.thirdPartyDocumentKinds,
        thirdPartyDocumentsOther: block.thirdPartyDocumentsOther,
      }
    : {}),
  ...(block.equipmentCheck !== null ? { equipmentCheck: block.equipmentCheck } : {}),
  ...(block.note ? { note: block.note } : {}),
});

export const applyImportEquipment = (equipment: EquipmentDetails, block: OrganizerImportBlockData["mandatoryEquipment"]): EquipmentDetails => ({
  ...equipment,
  items: block.items.map((item, index) => ({
    id: importId("equipment", index),
    label: item.label,
    required: item.required,
    cold: item.cold,
    heat: item.heat,
    note: item.note,
  })),
});

export const applyImportRunnerInfo = (runnerInfo: RunnerInfoDetails, block: OrganizerImportBlockData["runnerInfo"]): RunnerInfoDetails => ({
  ...runnerInfo,
  startAreaDetails: {
    location: block.startArea.address
      ? { ...runnerInfo.startAreaDetails.location, label: block.startArea.address, source: "manual" }
      : runnerInfo.startAreaDetails.location,
    opensAt: block.startArea.opensAt ?? runnerInfo.startAreaDetails.opensAt,
    note: block.startArea.note ?? runnerInfo.startAreaDetails.note,
  },
  briefingDetails: {
    location: block.briefing.location
      ? { ...runnerInfo.briefingDetails.location, label: block.briefing.location, source: "manual" }
      : runnerInfo.briefingDetails.location,
    date: block.briefing.date ?? runnerInfo.briefingDetails.date,
    time: block.briefing.time ?? runnerInfo.briefingDetails.time,
    videoUrl: block.briefing.videoUrl ?? runnerInfo.briefingDetails.videoUrl,
    mandatory: block.briefing.mandatory ?? runnerInfo.briefingDetails.mandatory,
    note: block.briefing.note ?? runnerInfo.briefingDetails.note,
  },
  rulesDetails: {
    regulationUrl: block.rules.regulationUrl ?? runnerInfo.rulesDetails.regulationUrl,
    keyRules: {
      polesAllowed: block.rules.polesAllowed ?? runnerInfo.rulesDetails.keyRules.polesAllowed,
      cupRequired: block.rules.cupRequired ?? runnerInfo.rulesDetails.keyRules.cupRequired,
      musicAllowed: block.rules.musicAllowed ?? runnerInfo.rulesDetails.keyRules.musicAllowed,
      outsideAssistanceForbidden: block.rules.outsideAssistanceForbidden ?? runnerInfo.rulesDetails.keyRules.outsideAssistanceForbidden,
    },
    note: block.rules.note ?? runnerInfo.rulesDetails.note,
  },
});

export const applyImportProgramme = (block: OrganizerImportBlockData["programme"]): OrganizerEventDetails["programme"] =>
  block.items.map((item, index) => ({
    id: importId("programme", index),
    type: item.type,
    title: item.title,
    date: item.date,
    startTime: item.startTime,
    endTime: item.endTime,
    location: item.location,
    description: item.description,
  }));

/** Aid-station details as stored on `race_aid_stations.organizer_details`: unknown facts keep the form defaults. */
export const applyImportAidStationDetails = (details: ImportAidStationDetails): Partial<OrganizerAidStationDetails> => ({
  ...(details.stationType ? { stationType: details.stationType } : {}),
  cutoffTime: details.cutoffTime,
  cutoffDayOffset: details.cutoffTime ? details.cutoffDayOffset : null,
  dropBagAvailable: details.dropBagAvailable ?? false,
  amenities: {
    toilets: details.amenities.toilets ?? false,
    shelter: details.amenities.shelter ?? false,
    medical: details.amenities.medical ?? false,
    hotDrinks: details.amenities.hotDrinks ?? false,
    hotFood: details.amenities.hotFood ?? false,
  },
  maxStopMinutes: details.maxStopMinutes,
  supportersAccess: details.supportersAccess,
  note: details.note,
});

/** Current form content expressed as blocks, so the review can show "what you have" beside the proposal. */
export function currentEventBlocks(details: OrganizerEventDetails): Partial<Record<OrganizerImportBlockKind, OrganizerImportBlockValue>> {
  const blocks: Partial<Record<OrganizerImportBlockKind, OrganizerImportBlockValue>> = {};
  const set = (kind: OrganizerImportBlockKind, raw: unknown) => {
    const value = buildOrganizerImportBlockValue(kind, raw);
    if (value) blocks[kind] = value;
  };
  if (details.emergencyContact.name || details.emergencyContact.phone) set("emergencyContact", details.emergencyContact);
  const equipment = currentEquipmentBlock(details.mandatoryEquipment);
  if (equipment) blocks.mandatoryEquipment = equipment;
  const bibPickup = currentBibPickupBlock(details.bibPickup);
  if (bibPickup) blocks.bibPickup = bibPickup;
  if (details.access.parkings.length > 0) {
    set("parkings", {
      items: details.access.parkings.map((parking) => ({
        name: parking.name,
        address: parking.location.label,
        capacity: parking.capacity && parking.capacity > 0 ? parking.capacity : null,
        paid: parking.paid,
        note: parking.note,
      })),
    });
  }
  if (details.access.shuttleLines.length > 0) {
    set("shuttleLines", {
      items: details.access.shuttleLines.map((line) => ({
        from: line.from.label ?? "Départ",
        to: line.to.label ?? "Arrivée",
        days: line.days,
        startTime: normalizeImportClock(line.startTime),
        endTime: normalizeImportClock(line.endTime),
        frequencyMinutes: line.frequencyMinutes,
        bookingUrl: line.bookingUrl,
        free: line.free,
        note: line.note,
      })),
    });
  }
  if (details.programme.length > 0) {
    set("programme", {
      items: details.programme.map((item) => ({
        type: item.type,
        title: item.title,
        date: normalizeImportDate(item.date),
        startTime: normalizeImportClock(item.startTime),
        endTime: normalizeImportClock(item.endTime),
        location: item.location,
        description: item.description,
      })),
    });
  }
  return blocks;
}

export function currentEquipmentBlock(equipment: EquipmentDetails): OrganizerImportBlockValue | null {
  if (equipment.items.length === 0) return null;
  return buildOrganizerImportBlockValue("mandatoryEquipment", {
    items: equipment.items.map((item) => ({ label: item.label, required: item.required, cold: item.cold, heat: item.heat, note: item.note })),
  });
}

export function currentBibPickupBlock(bibPickup: BibPickupDetails): OrganizerImportBlockValue | null {
  const hasContent = bibPickup.locations.length > 0 || bibPickup.requiredDocumentKinds.length > 0 || bibPickup.thirdPartyPickupAllowed !== null;
  if (!hasContent) return null;
  return buildOrganizerImportBlockValue("bibPickup", {
    locations: bibPickup.locations.map((location) => ({
      place: location.location ?? location.locationDetails.label ?? "Retrait des dossards",
      address: location.locationDetails.label,
      slots: location.slots.map((slot) => ({
        date: normalizeImportDate(slot.date),
        startTime: normalizeImportClock(slot.startTime),
        endTime: normalizeImportClock(slot.endTime),
      })),
    })),
    requiredDocumentKinds: bibPickup.requiredDocumentKinds,
    requiredDocumentsOther: bibPickup.requiredDocumentsOther,
    thirdPartyPickupAllowed: bibPickup.thirdPartyPickupAllowed,
    thirdPartyDocumentKinds: bibPickup.thirdPartyDocumentKinds,
    thirdPartyDocumentsOther: bibPickup.thirdPartyDocumentsOther,
    equipmentCheck: bibPickup.equipmentCheck,
    note: bibPickup.note,
  });
}

export function currentRunnerInfoBlock(runnerInfo: RunnerInfoDetails): OrganizerImportBlockValue | null {
  return buildOrganizerImportBlockValue("runnerInfo", {
    startArea: {
      address: runnerInfo.startAreaDetails.location.label,
      opensAt: normalizeImportClock(runnerInfo.startAreaDetails.opensAt),
      note: runnerInfo.startAreaDetails.note,
    },
    briefing: {
      date: normalizeImportDate(runnerInfo.briefingDetails.date),
      time: normalizeImportClock(runnerInfo.briefingDetails.time),
      location: runnerInfo.briefingDetails.location.label,
      videoUrl: runnerInfo.briefingDetails.videoUrl,
      // The form stores a plain switch: "off" is its default, not a stated fact.
      mandatory: runnerInfo.briefingDetails.mandatory ? true : null,
      note: runnerInfo.briefingDetails.note,
    },
    rules: {
      regulationUrl: runnerInfo.rulesDetails.regulationUrl,
      polesAllowed: runnerInfo.rulesDetails.keyRules.polesAllowed,
      cupRequired: runnerInfo.rulesDetails.keyRules.cupRequired,
      musicAllowed: runnerInfo.rulesDetails.keyRules.musicAllowed,
      outsideAssistanceForbidden: runnerInfo.rulesDetails.keyRules.outsideAssistanceForbidden,
      note: runnerInfo.rulesDetails.note,
    },
  });
}

/** Order-insensitive canonical form used to tell "same block" from "different block". */
export function canonicalizeImportBlock(value: OrganizerImportBlockValue): string {
  const normalize = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(normalize);
    if (input && typeof input === "object") {
      return Object.fromEntries(
        Object.entries(input as Record<string, unknown>)
          .filter(([, child]) => child !== null && child !== undefined && child !== false && !(Array.isArray(child) && child.length === 0))
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, child]) => [key, normalize(child)])
      );
    }
    if (typeof input === "string") {
      return input.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("fr-FR").replace(/[^a-z0-9]+/g, " ").trim();
    }
    return input;
  };
  return JSON.stringify([value.block, normalize(value.data)]);
}
