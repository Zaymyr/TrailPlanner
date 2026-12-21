"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";

import { Button } from "../../../components/ui/button";
import { CommandPalette, useCommandPaletteShortcut, type CommandItem } from "../../../components/ui/CommandPalette";
import { filterCommandItems } from "../../../components/ui/command-palette-filter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { cn } from "../../../components/utils";
import {
  OnboardingOverlay,
  type OnboardingOverlayCopy,
} from "../../../components/race-planner/OnboardingOverlay";
import { buildCumulativeElevationTotals, GpxParseError, parseGpx } from "../../../lib/gpx/parseGpx";
import { type FuelType } from "../../../lib/fuel-types";
import { normalizeImportedWaypoints } from "../../../lib/gpx/normalizeImportedWaypoints";
import {
  defaultOrganizerAidStationDetails,
  defaultOrganizerRaceDetails,
  type OrganizerEventDetails,
} from "../../../lib/organizer-dashboard-details";
import type { FuelProduct } from "../../../lib/product-types";
import type { OrganizerTier } from "../../../lib/organizer-entitlements";
import type { OrganizerFeatureKey } from "../../../lib/organizer-features";
import {
  ORGANIZER_MODULES,
  ORGANIZER_TIER_LABEL,
  ORGANIZER_TIER_PRICE_EUR,
  ORGANIZER_TIER_RANK,
  getMinimumOrganizerPublicationTier,
  getOrganizerModuleState,
  type OrganizerAdvancedGroupKey,
  type OrganizerEditionModuleKey,
  type OrganizerModuleKey,
  type OrganizerRaceModuleKey,
} from "../../../lib/organizer-modules";
import { useVerifiedSession } from "../../hooks/useVerifiedSession";
import {
  getChangedFieldNames,
  getDaysUntilDate,
  trackOrganizerCheckoutStarted,
  trackOrganizerEventUpdated,
  trackOrganizerOfferViewed,
  trackOrganizerPurchaseVerified,
  trackOrganizerRaceCreated,
  trackOrganizerRaceUpdated,
} from "../../../lib/product-analytics";
import { buildOrganizerCompletion, type OrganizerCompletionSummary, type OrganizerModuleId } from "./completion";
import { ADD_FORMAT_TAB_ID, emptyProductForm, EVENT_TAB_ID, MAX_EVENT_IMAGE_SIZE_BYTES } from "./dashboard/constants";
import { ContextualHelp, OrganizerToast, type RacebookVisibilityState } from "./dashboard/controls";
import { trackOrganizerFieldSearchNoResult, trackOrganizerFieldSearchSelected } from "./dashboard/field-search-analytics";
import { buildOrganizerFieldSearch, type OrganizerFieldTarget } from "./dashboard/field-search-index";
import { waitAndRevealOrganizerField } from "./dashboard/field-search-reveal";
import {
  clearOrganizerDataCache,
  invalidateOrganizerGpxPreviewCache,
  invalidateOrganizerRaceDataCache,
  invalidateOrganizerRaceSidecarsCache,
  readOrganizerGpxPreviewCache,
  readOrganizerProductCatalogCache,
  readOrganizerRaceSidecarsCache,
  writeOrganizerGpxPreviewCache,
  writeOrganizerProductCatalogCache,
  writeOrganizerRaceSidecarsCache,
  type OrganizerRaceSidecars,
} from "./dashboard/data-cache";
import { AccessEditor, BibPickupEditor, EquipmentEditor, RaceBibPickupEditor } from "./dashboard/detail-editors";
import { EventInfoEditor, FormatsEditor } from "./dashboard/event-format-editors";
import { isValidInstagramUrl, normalizeInstagramUrl } from "./dashboard/form-kit/validation";
import { ConfirmDialog, MultiFileField, SaveStatus, SectionHeader, SelectField } from "./dashboard/form-kit";
import {
  aidStationRowsToDrafts,
  applyGpxStatsToRaceForm,
  buildEventDraft,
  buildOrganizerFormatSavePlan,
  buildProductsById,
  cloneJson,
  createEmptyEventForm,
  createEmptyRaceForm,
  createRaceFormFromEventDefaults,
  eventToForm,
  getAvailableEditionYears,
  getEventEdition,
  getRaceEditionYear,
  getRaceEditionYearLabel,
  getRaceEditionYearValue,
  groupRacesBySeries,
  getModuleDescription,
  getModuleForTab,
  getModuleTitle,
  getOrganizerDirtyScopeKey,
  isOrganizerScopeSavePending,
  shouldSaveActiveRaceBeforeRacebookChange,
  shouldOpenPublicationOffer,
  normalizeGpxPreview,
  normalizeOrganizerEventDetail,
  raceToForm,
  RACE_DETAILS_MODULE_IDS,
  sortAidStationsByDistance,
  syncAidStationWithGpxPreview,
  syncAidStationsWithGpxPreview,
  toNumberOrNull,
  type OrganizerAidStationRow,
} from "./dashboard/helpers";
import {
  isOrganizerImportDocumentMimeType,
  removeTemporaryOrganizerImportDocuments,
  uploadTemporaryOrganizerImportDocuments,
  WEBSITE_IMPORT_MAX_DOCUMENT_BYTES,
  type OrganizerImportDocumentReference,
  type OrganizerImportUploadProgress,
} from "./dashboard/organizer-import-documents";
import { shouldOpenOrganizerOnboarding } from "./dashboard/onboarding";
import { OrganizerInvoicesDialog } from "./dashboard/invoices-dialog";
import { OrganizerAnalyticsPanel } from "./dashboard/analytics-panel";
import { SponsorReportCard } from "./dashboard/sponsor-report-card";
import { PublicationReview, type PublicationAffiliateSlot } from "./dashboard/publication-review";
import { hasBlockingRacebookPublicationIssue, type RacebookPublicationIssue } from "../../../lib/racebook-publication-checks";
import {
  buildInitialWebsiteImportFieldSelections,
  buildInitialWebsiteImportFormatDecisions,
} from "./dashboard/website-import-review-details";
import { describeWebsiteImportQuota, describeWebsiteImportWaiting } from "./dashboard/website-import-status";
import {
  trackWebsiteImportAllowanceExhausted,
  trackWebsiteImportApplied,
  trackWebsiteImportFailed,
  trackWebsiteImportFormatsFound,
  trackWebsiteImportStarted,
} from "./dashboard/website-import-analytics";
import {
  CompletionTabsPanel,
  OrganizerNoMembershipCard,
  OrganizerProgressRail,
  OrganizerSignedOutCard,
  OrganizerSummaryHeader,
} from "./dashboard/shell";
import type {
  AidStationDraft,
  ClaimRow,
  EditionRequestRow,
  EventFormValues,
  GpxPreview,
  MembershipRow,
  OrganizerEventDetail,
  PublicationRequestRow,
  RacebookPublicationHistoryItem,
  RacebookPublicationState,
  ProductFormValues,
  RaceFormat,
  RaceFormValues,
  RelayPointDraft,
  StationProduct,
  SupporterPointDraft,
  WebsiteImportDiscoveryResponse,
  WebsiteImportFieldSelection,
  WebsiteImportFormatDecision,
  WebsiteImportQuota,
  WebsiteImportReviewWorkflow,
  WebsiteImportWorkflow,
} from "./dashboard/types";

const MAX_RACE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const RACE_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif"] as const;
const MAX_UPDATE_MESSAGE_LENGTH = 280;
const ORGANIZER_MODULE_ICON_PATHS: Record<OrganizerModuleId, string> = {
  event: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 11v5 M12 7.5h.01",
  formats: "m3 19 6-10 4 6 3-4 5 8Z",
  aidStations: "M12 3.5s6 6.6 6 10.5a6 6 0 0 1-12 0c0-3.9 6-10.5 6-10.5Z",
  equipment: "M6 8h12a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a1 1 0 0 1 1-1Z M9 8V6a3 3 0 0 1 6 0v2 M9 13h6",
  bibPickup: "M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z M8 10h8 M8 14h5",
  access: "M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11Z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  products: "M12 5v14 M5 12h14",
  services: "M3 11.5 12 4l9 7.5 M5.5 10v10h13V10 M10 20v-5h4v5",
  awards: "M8 4h8v5a4 4 0 0 1-8 0V4Z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8.5 20h7",
  branding: "M12 21a9 9 0 1 1 0-18c4.97 0 9 3.6 9 8 0 2.2-1.8 3.5-4 3.5h-2a2 2 0 0 0-1.5 3.3c.6.7.2 3.2-1.5 3.2Z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01",
  sponsors: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
};

function OrganizerModuleIcon({ moduleId }: { moduleId: OrganizerModuleId }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ORGANIZER_MODULE_ICON_PATHS[moduleId]} />
    </svg>
  );
}

const isValidHttpsUrl = (value?: string | null) => {
  if (!value?.trim()) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

const isValidPhone = (value?: string | null) => !value?.trim() || /^\+?[0-9][0-9 .()/-]{2,}$/.test(value.trim());

const getEventValidationMessage = (form: EventFormValues) => !form.name.trim()
  ? "Indique le nom de l’événement."
  : !form.location.trim()
    ? "Indique le lieu de l’événement."
    : !form.editionStartDate || !form.editionEndDate
      ? "Indique les dates de début et de fin de l’édition."
      : form.editionEndDate < form.editionStartDate
        ? "La date de fin doit suivre la date de début."
        : !isValidHttpsUrl(form.organizerDetails.officialWebsiteUrl)
          ? "Le site officiel doit être une adresse complète commençant par https://."
          : !isValidInstagramUrl(form.organizerDetails.instagramUrl ?? "") || !isValidHttpsUrl(form.organizerDetails.facebookUrl)
            ? "Les liens sociaux doivent être des adresses complètes commençant par https://."
            : !isValidPhone(form.organizerDetails.emergencyContact.phone)
              ? "Le numéro du contact d’urgence est invalide."
              : null;
type OrganizerPricingIntent = "publication" | "notification" | "upgrade";
const WEBSITE_IMPORT_REQUIRED_FIELD_LABELS: Record<string, string> = {
  race_date: "date",
  distance_km: "distance",
  elevation_gain_m: "D+",
};
const EMPTY_DIRTY_MODULES = new Set<OrganizerModuleId>();
const ORGANIZER_ONBOARDING_COPY: OnboardingOverlayCopy = {
  closeLabel: "Passer le guide",
  stepOf: "Étape {current} sur {total}",
  next: "Suivant",
  previous: "Précédent",
  finish: "Configurer mes sections",
  steps: [
    {
      title: "Ton espace course",
      description: "Retrouvez ici la course active, son avancement et les actions principales.",
    },
    {
      title: "Course et édition",
      description: "Recherche une course puis choisis l’année que tu souhaites mettre à jour.",
    },
    {
      title: "Commun ou par format",
      description: "Les informations communes valent pour toutes les courses. Chaque format possède ensuite ses propres contenus.",
    },
    {
      title: "Tes sections",
      description: "Cliquez sur une tuile pour l’ouvrir. Gris signifie vide, orange partiel et vert complet.",
    },
    {
      title: "Renseignez le contenu",
      description: "L’éditeur de la section sélectionnée s’ouvre ici. Après une modification, la barre de sauvegarde apparaît.",
    },
    {
      title: "Visibilité et publication",
      description: "Masqué retire le format du catalogue sans supprimer ses données. Privé le réserve à ton aperçu ; Public le rend accessible aux coureurs avec une offre active.",
    },
  ],
};
const ORGANIZER_ONBOARDING_TARGETS = [
  "organizer-onboarding-overview",
  "organizer-onboarding-selectors",
  "organizer-onboarding-scope-navigation",
  "organizer-onboarding-module-tiles",
  "organizer-onboarding-editor",
  "organizer-onboarding-visibility",
] as const;

const editorLoading = () => <div className="space-y-3" role="status" aria-label="Chargement de l’éditeur"><div className="h-10 animate-pulse rounded-md bg-muted" /><div className="h-24 animate-pulse rounded-md bg-muted/70" /><span className="sr-only">Chargement de l’éditeur…</span></div>;
const AidStationsEditor = dynamic(
  () => import("./dashboard/aid-stations-editor").then((module) => module.AidStationsEditor),
  { loading: editorLoading }
);
const CourseTerrainBlock = dynamic(
  () => import("./dashboard/course-terrain/course-terrain-block").then((module) => module.CourseTerrainBlock),
  { loading: editorLoading }
);
const AwardsEditor = dynamic(
  () => import("./dashboard/structured-content-editors").then((module) => module.AwardsEditor),
  { loading: editorLoading }
);
const ProgrammeEditor = dynamic(
  () => import("./dashboard/programme-editor").then((module) => module.ProgrammeEditor),
);
const EditionServicesEditor = dynamic(
  () => import("./dashboard/structured-content-editors").then((module) => module.EditionServicesEditor),
  { loading: editorLoading }
);
const StartWavesEditor = dynamic(
  () => import("./dashboard/structured-content-editors").then((module) => module.StartWavesEditor),
  { loading: editorLoading }
);
const ProductPickerModal = dynamic(
  () => import("./dashboard/products-editor").then((module) => module.ProductPickerModal)
);
const ProductsEditor = dynamic(
  () => import("./dashboard/products-editor").then((module) => module.ProductsEditor),
  { loading: editorLoading }
);
const SponsorsEditor = dynamic(
  () => import("./dashboard/sponsors-editor").then((module) => module.SponsorsEditor),
  { loading: editorLoading }
);
const BrandingEditor = dynamic(
  () => import("./dashboard/branding-editor").then((module) => module.BrandingEditor),
  { loading: editorLoading }
);
const WebsiteImportFieldReview = dynamic(
  () => import("./dashboard/website-import-review-details").then((module) => module.WebsiteImportFieldReview),
  { loading: editorLoading }
);
const WebsiteImportFormatDiscoveryReview = dynamic(
  () => import("./dashboard/website-import-review-details").then((module) => module.WebsiteImportFormatDiscoveryReview),
  { loading: editorLoading }
);

type OrganizerSaveOptions = {
  background?: boolean;
  reloadEvent?: boolean;
  scopeRevision?: number;
};

type OrganizerRaceEventUpdate = {
  id: string;
  event_id: string;
  race_id: string | null;
  message: string;
  created_at: string;
  created_by?: string | null;
};

type OrganizerPricingContext = {
  eventId: string;
  eventName: string;
  editionId: string;
  editionYear: string;
  tier: OrganizerTier;
};

type PaidOrganizerTier = Exclude<OrganizerTier, "visibility">;

type OrganizerModuleSettingsPayload = {
  setupCompletedAt: string | null;
  tier: OrganizerTier;
  featureGrants: OrganizerFeatureKey[];
  edition: Record<OrganizerEditionModuleKey, boolean>;
  races: Record<string, Record<OrganizerRaceModuleKey, boolean>>;
};

type OrganizerStartWaveSummary = {
  raceId: string;
  count: number;
  referenceStartTime: string | null;
};

const ORGANIZER_OFFER_DETAILS: Record<PaidOrganizerTier, { description: string; features: string[] }> = {
  essential: {
    description: "Le Livret coureur simple pour centraliser les informations indispensables.",
    features: ["Publication mobile", "Course, GPX et profil", "Matériel, dossard et accès", "Ravitaillements simples"],
  },
  complete: {
    description: "La logistique détaillée pour les événements établis.",
    features: ["Tout Essentiel", "SAS, barrières et ravitos détaillés", "Services, navettes et podiums", "Notifications et duplication annuelle"],
  },
  signature: {
    description: "L’expérience complète, personnalisée et valorisable auprès des partenaires.",
    features: ["Tout Complet", "Relais et produits officiels", "Sponsors et suivi des clics", "Identité visuelle du livret"],
  },
};

const paidOrganizerTiers: PaidOrganizerTier[] = ["essential", "complete", "signature"];

export function OrganizerDashboard({
  requestedEventId = null,
  requestedImportUrl = null,
}: {
  requestedEventId?: string | null;
  requestedImportUrl?: string | null;
}) {
  const { session, isLoading } = useVerifiedSession();
  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [editionRequests, setEditionRequests] = useState<EditionRequestRow[]>([]);
  const [publicationRequests, setPublicationRequests] = useState<PublicationRequestRow[]>([]);
  const [publicationStatesByRace, setPublicationStatesByRace] = useState<Record<string, RacebookPublicationState>>({});
  const [publicationHistory, setPublicationHistory] = useState<RacebookPublicationHistoryItem[]>([]);
  const [publicationHistoryRaceId, setPublicationHistoryRaceId] = useState<string | null>(null);
  const [publicationDialog, setPublicationDialog] = useState<{
    raceId: string;
    label: string;
    changedFields: string[];
    checks: RacebookPublicationIssue[];
    affiliateSlots: PublicationAffiliateSlot[];
    partnersOptionAvailable: boolean;
    loading: boolean;
  } | null>(null);
  const [publicationHistoryDialog, setPublicationHistoryDialog] = useState<{
    raceId: string;
    label: string;
    intent: "history" | "restore";
  } | null>(null);
  const [restorePublication, setRestorePublication] = useState<{
    raceId: string;
    label: string;
    publication: RacebookPublicationHistoryItem;
  } | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventDetail, setEventDetail] = useState<OrganizerEventDetail | null>(null);
  const [eventForm, setEventForm] = useState<EventFormValues>(() => createEmptyEventForm());
  const [activeTab, setActiveTab] = useState(EVENT_TAB_ID);
  const [selectedEditionYear, setSelectedEditionYear] = useState("");
  const [activeModule, setActiveModule] = useState<OrganizerModuleId>("event");
  const [raceForm, setRaceForm] = useState<RaceFormValues>(() => createEmptyRaceForm());
  const [newRaceForm, setNewRaceForm] = useState<RaceFormValues>(() => createEmptyRaceForm());
  const [newRaceImageFile, setNewRaceImageFile] = useState<File | null>(null);
  const [newRaceGpxFile, setNewRaceGpxFile] = useState<File | null>(null);
  const [newEditionDate, setNewEditionDate] = useState("");
  const [newEditionEndDate, setNewEditionEndDate] = useState("");
  const [aidStations, setAidStations] = useState<AidStationDraft[]>([]);
  const [relayPoints, setRelayPoints] = useState<RelayPointDraft[]>([]);
  const [supporterPoints, setSupporterPoints] = useState<SupporterPointDraft[]>([]);
  const [expandedStationKey, setExpandedStationKey] = useState<string | null>(null);
  const [fieldSearchOpen, setFieldSearchOpen] = useState(false);
  const [fieldSearchQuery, setFieldSearchQuery] = useState("");
  const [pendingFieldTarget, setPendingFieldTarget] = useState<OrganizerFieldTarget | null>(null);
  const [stationProducts, setStationProducts] = useState<StationProduct[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<FuelProduct[]>([]);
  const [sidecarLoadedRaceId, setSidecarLoadedRaceId] = useState<string | null>(null);
  const [gpxLoadedRaceKey, setGpxLoadedRaceKey] = useState<string | null>(null);
  const [productPickerStationId, setProductPickerStationId] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [productStationId, setProductStationId] = useState<string | null>(null);
  const [productForm, setProductForm] = useState<ProductFormValues>(emptyProductForm);
  const [dirtyModulesByScope, setDirtyModulesByScope] = useState<Record<string, Set<OrganizerModuleId>>>({});
  const [pendingRevisionByScope, setPendingRevisionByScope] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "saving" | "uploading">("idle");
  const [autosaveState, setAutosaveState] = useState<"idle" | "saving" | "saved" | "error">("saved");
  const [lastAutosavedAt, setLastAutosavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const [gpxPreview, setGpxPreview] = useState<GpxPreview | null>(null);
  const [eventUpdatesDialogOpen, setEventUpdatesDialogOpen] = useState(false);
  const [invoicesDialogOpen, setInvoicesDialogOpen] = useState(false);
  const [pricingDialogOpen, setPricingDialogOpen] = useState(false);
  const [dashboardView, setDashboardView] = useState<"content" | "analytics">("content");
  const [pricingIntent, setPricingIntent] = useState<OrganizerPricingIntent>("upgrade");
  const [moduleSettingsOpen, setModuleSettingsOpen] = useState(false);
  const [organizerOnboardingOpen, setOrganizerOnboardingOpen] = useState(false);
  const [organizerOnboardingStep, setOrganizerOnboardingStep] = useState(0);
  const [moduleSettings, setModuleSettings] = useState<OrganizerModuleSettingsPayload | null>(null);
  const [moduleSettingsDraft, setModuleSettingsDraft] = useState<Partial<Record<OrganizerModuleKey, boolean>>>({});
  const [moduleSettingsSaving, setModuleSettingsSaving] = useState(false);
  const [startWaveSummary, setStartWaveSummary] = useState<OrganizerStartWaveSummary | null>(null);
  const startWaveSummaryRef = useRef<OrganizerStartWaveSummary | null>(null);
  const [pricingContext, setPricingContext] = useState<OrganizerPricingContext | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<Exclude<OrganizerTier, "visibility"> | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [eventUpdateMessage, setEventUpdateMessage] = useState("");
  const [eventUpdateRaceId, setEventUpdateRaceId] = useState<string | null>(null);
  const [eventUpdateError, setEventUpdateError] = useState<string | null>(null);
  const [eventUpdateSending, setEventUpdateSending] = useState(false);
  const [eventUpdateDeletingId, setEventUpdateDeletingId] = useState<string | null>(null);
  const [eventUpdateDeleteConfirmation, setEventUpdateDeleteConfirmation] = useState<OrganizerRaceEventUpdate | null>(null);
  const [destructiveConfirmation, setDestructiveConfirmation] = useState<"gpx" | "race" | null>(null);
  const [eventFavoriteCount, setEventFavoriteCount] = useState<number | null>(null);
  const [eventUpdates, setEventUpdates] = useState<OrganizerRaceEventUpdate[]>([]);
  const [sponsorSummary, setSponsorSummary] = useState<{ editionId: string; sponsors: number; clicks: number } | null>(null);
  const [brandingSummary, setBrandingSummary] = useState<{ editionId: string; configured: boolean; unpublished: boolean } | null>(null);
  const [websiteImportOpen, setWebsiteImportOpen] = useState(false);
  const [websiteImportUrl, setWebsiteImportUrl] = useState("");
  const [websiteImportFormatUrls, setWebsiteImportFormatUrls] = useState<string[]>([""]);
  const [websiteImportDocuments, setWebsiteImportDocuments] = useState<File[]>([]);
  const [websiteImportUploadProgress, setWebsiteImportUploadProgress] = useState<OrganizerImportUploadProgress | null>(null);
  const [websiteImportWorkflow, setWebsiteImportWorkflow] = useState<WebsiteImportWorkflow | null>(null);
  const [websiteImportFormatDecisions, setWebsiteImportFormatDecisions] = useState<WebsiteImportFormatDecision[]>([]);
  const [websiteImportFieldSelections, setWebsiteImportFieldSelections] = useState<Record<string, WebsiteImportFieldSelection>>({});
  const [websiteImportError, setWebsiteImportError] = useState<string | null>(null);
  const [websiteImportBusyAction, setWebsiteImportBusyAction] = useState<
    "discover" | "confirm" | "analyze" | "apply" | null
  >(null);
  const [websiteImportQuota, setWebsiteImportQuota] = useState<WebsiteImportQuota | null>(null);
  const [websiteImportElapsedSeconds, setWebsiteImportElapsedSeconds] = useState(0);
  const [websiteImportReadingStarted, setWebsiteImportReadingStarted] = useState(false);
  const [websiteImportQuotaRefresh, setWebsiteImportQuotaRefresh] = useState(0);
  const websiteImportExhaustedTrackedRef = useRef(false);
  const handledWebsiteImport = useRef<string | null>(null);
  const selectedEventIdRef = useRef<string | null>(null);
  const activeRaceIdRef = useRef<string | null>(null);
  const activeTabRef = useRef(activeTab);
  const selectedEditionYearRef = useRef(selectedEditionYear);
  const organizerLoadAbortRef = useRef<AbortController | null>(null);
  const eventLoadAbortRef = useRef<AbortController | null>(null);
  const eventUpdatesAbortRef = useRef<AbortController | null>(null);
  const websiteImportAbortRef = useRef<AbortController | null>(null);
  const dirtyRevisionByScopeRef = useRef<Record<string, number>>({});
  const backgroundSaveQueuesRef = useRef<Record<string, Promise<boolean>>>({});
  const saveCurrentScopeInBackgroundRef = useRef<() => void>(() => undefined);
  const sidecarRequestsRef = useRef(new Map<string, Promise<OrganizerRaceSidecars | null>>());
  const catalogProductsRequestRef = useRef<Promise<FuelProduct[] | null> | null>(null);
  const gpxRequestsRef = useRef(new Map<string, Promise<GpxPreview | null>>());
  const cacheOwnerIdRef = useRef<string | null>(null);
  const cacheGenerationRef = useRef(0);
  const previousActiveTierRef = useRef<OrganizerTier>("visibility");
  const resetSidecarsForRaceIdRef = useRef<string | null>(null);
  const requestedBootstrapEventIdRef = useRef(requestedEventId);
  const skipNextEventLoadRef = useRef<string | null>(null);

  const accessToken = session?.accessToken ?? null;
  const isAdmin = session?.role === "admin" || session?.roles?.includes("admin") === true;
  selectedEventIdRef.current = selectedEventId;
  activeTabRef.current = activeTab;
  selectedEditionYearRef.current = selectedEditionYear;
  const selectedMembership = memberships.find((membership) => membership.event_id === selectedEventId) ?? memberships[0] ?? null;
  const raceSeriesGroups = useMemo(() => groupRacesBySeries(eventDetail?.races ?? []), [eventDetail?.races]);
  const activeEdition = getEventEdition(eventDetail, selectedEditionYear);
  const workspaceRaceSeriesGroups = useMemo(
    () => raceSeriesGroups.filter((group) => group.races.some((race) =>
      getRaceEditionYear(race, eventDetail?.editions ?? []) === selectedEditionYear
    )),
    [eventDetail?.editions, raceSeriesGroups, selectedEditionYear]
  );
  const activeTier = activeEdition?.entitlement?.status === "active" ? activeEdition.entitlement.tier : "visibility";
  const websiteImportExistingRaces = useMemo(
    () => (eventDetail?.races ?? []).filter((race) =>
      activeEdition
        ? race.edition_id === activeEdition.id || (!race.edition_id && getRaceEditionYearValue(race.race_date) === selectedEditionYear)
        : false
    ),
    [activeEdition, eventDetail?.races, selectedEditionYear]
  );
  const eventUpdateRaceOptions = (eventDetail?.races ?? []).filter(
    (race) => race.is_live && (!activeEdition || race.edition_id === activeEdition.id)
  );
  const activeSeries =
    activeTab === EVENT_TAB_ID || activeTab === ADD_FORMAT_TAB_ID
      ? null
      : workspaceRaceSeriesGroups.find((group) => group.id === activeTab) ?? null;
  const activeRace =
    activeSeries?.races.find((race) =>
      race.edition_id === activeEdition?.id || getRaceEditionYearValue(race.race_date) === selectedEditionYear
    ) ??
    null;
  activeRaceIdRef.current = activeRace?.id ?? null;

  useEffect(() => {
    if (activeTab === EVENT_TAB_ID || activeTab === ADD_FORMAT_TAB_ID) return;
    if (workspaceRaceSeriesGroups.some((group) => group.id === activeTab)) return;
    setActiveTab(EVENT_TAB_ID);
    setActiveModule("event");
  }, [activeTab, workspaceRaceSeriesGroups]);
  const currentStartWaveSummary = startWaveSummary?.raceId === activeRace?.id ? startWaveSummary : null;
  const currentStartWaveCount = currentStartWaveSummary?.count ?? activeRace?.startWaveCount ?? 0;
  const currentStartTime = currentStartWaveCount > 0 && currentStartWaveSummary?.referenceStartTime
    ? currentStartWaveSummary.referenceStartTime
    : raceForm.organizerDetails.schedule.startTime ?? "";

  const handleStartWaveSummaryChange = useCallback((summary: OrganizerStartWaveSummary) => {
    const previous = startWaveSummaryRef.current;
    if (
      previous?.raceId === summary.raceId
      && previous.count > 0
      && summary.count === 0
      && previous.referenceStartTime
    ) {
      setRaceForm((current) => ({
        ...current,
        organizerDetails: {
          ...current.organizerDetails,
          schedule: {
            ...current.organizerDetails.schedule,
            startTime: previous.referenceStartTime,
          },
        },
      }));
    }
    startWaveSummaryRef.current = summary;
    setStartWaveSummary((current) =>
      current?.raceId === summary.raceId
      && current.count === summary.count
      && current.referenceStartTime === summary.referenceStartTime
        ? current
        : summary
    );
  }, []);

  const enabledCompletionModules = useMemo(() => {
    const eventModules = new Set<OrganizerModuleId>(["event"]);
    const races: Record<string, Set<OrganizerModuleId>> = {};
    const editionEnabled = (key: OrganizerEditionModuleKey) =>
      moduleSettings ? moduleSettings.edition[key] : true;
    if (editionEnabled("equipment")) eventModules.add("equipment");
    if (editionEnabled("bib_pickup")) eventModules.add("bibPickup");
    if (editionEnabled("access")) eventModules.add("access");
    if (editionEnabled("services")) eventModules.add("services");
    if (editionEnabled("branding")) eventModules.add("branding");
    if (editionEnabled("sponsors")) eventModules.add("sponsors");
    for (const race of eventDetail?.races ?? []) {
      const enabled = new Set<OrganizerModuleId>(["formats"]);
      if (editionEnabled("equipment")) enabled.add("equipment");
      if (editionEnabled("bib_pickup")) enabled.add("bibPickup");
      if (editionEnabled("access")) enabled.add("access");
      const raceSettings = moduleSettings?.races[race.id];
      const raceEnabled = (key: OrganizerRaceModuleKey) =>
        moduleSettings ? raceSettings?.[key] ?? false : true;
      if (raceEnabled("aid_stations") || raceEnabled("supporter_points")) enabled.add("aidStations");
      if (raceEnabled("awards")) enabled.add("awards");
      races[race.id] = enabled;
    }
    return { event: eventModules, races };
  }, [eventDetail?.races, moduleSettings]);

  useEffect(() => {
    const ownerId = session?.id ?? null;
    if (cacheOwnerIdRef.current === ownerId) return;
    clearOrganizerDataCache();
    cacheGenerationRef.current += 1;
    sidecarRequestsRef.current.clear();
    gpxRequestsRef.current.clear();
    catalogProductsRequestRef.current = null;
    cacheOwnerIdRef.current = ownerId;
  }, [session?.id]);

  const activeDirtyScopeKey = getOrganizerDirtyScopeKey(selectedEventId, activeTab, activeRace?.id ?? null);
  const currentScopeDirtyModules = activeDirtyScopeKey
    ? dirtyModulesByScope[activeDirtyScopeKey] ?? EMPTY_DIRTY_MODULES
    : EMPTY_DIRTY_MODULES;
  const activeRaceSidecarsReady = Boolean(activeRace && sidecarLoadedRaceId === activeRace.id);
  const currentScopeSidecarsReady =
    !currentScopeDirtyModules.has("aidStations") || activeRaceSidecarsReady;
  const currentScopeRevision = activeDirtyScopeKey ? dirtyRevisionByScopeRef.current[activeDirtyScopeKey] ?? 0 : 0;
  const currentScopeIsSaving = activeDirtyScopeKey
    ? isOrganizerScopeSavePending(
        currentScopeDirtyModules.size,
        currentScopeRevision,
        pendingRevisionByScope[activeDirtyScopeKey]
      )
    : false;
  const dirtyModules = currentScopeIsSaving ? EMPTY_DIRTY_MODULES : currentScopeDirtyModules;
  const productPickerStation = productPickerStationId ? aidStations.find((station) => station.id === productPickerStationId) ?? null : null;
  const hasDirtyChanges = dirtyModules.size > 0;
  const hasAnyDirtyChanges = Object.values(dirtyModulesByScope).some((modules) => modules.size > 0);
  const currentPublicationRequests = publicationRequests.filter((request) => request.event_id === selectedEventId);
  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ id: Date.now(), type, message });
  }, []);
  const handleSponsorSummaryChange = useCallback((summary: { sponsors: number; clicks: number }) => {
    if (!activeEdition?.id) return;
    setSponsorSummary({ editionId: activeEdition.id, ...summary });
  }, [activeEdition?.id]);
  const handleBrandingSummaryChange = useCallback((summary: { configured: boolean; unpublished: boolean }) => {
    if (!activeEdition?.id) return;
    setBrandingSummary({ editionId: activeEdition.id, ...summary });
  }, [activeEdition?.id]);

  const formatUpdateDate = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  };

  const eventDraft = buildEventDraft(eventDetail, eventForm, activeRace, raceForm, selectedEditionYear);
  const productsById = useMemo(() => buildProductsById(catalogProducts, stationProducts), [catalogProducts, stationProducts]);
  const authHeaders = useMemo((): Record<string, string> => (accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), [accessToken]);
  const loadPublicationState = useCallback(async (raceId: string, includeHistory = false) => {
    if (!accessToken) return null;
    const response = await fetch(`/api/organizer/races/${raceId}/publications?limit=${includeHistory ? 10 : 1}`, {
      headers: authHeaders,
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      state: RacebookPublicationState;
      publications?: RacebookPublicationHistoryItem[];
    };
    setPublicationStatesByRace((current) => ({ ...current, [raceId]: payload.state }));
    if (includeHistory) {
      setPublicationHistoryRaceId(raceId);
      setPublicationHistory(payload.publications ?? []);
    }
    return payload.state;
  }, [accessToken, authHeaders]);

  useEffect(() => {
    const raceIds = websiteImportExistingRaces.map((race) => race.id);
    if (!accessToken || raceIds.length === 0) {
      setPublicationStatesByRace({});
      setPublicationHistory([]);
      setPublicationHistoryRaceId(null);
      return;
    }
    let cancelled = false;
    void Promise.all(raceIds.map(async (raceId) => {
      const response = await fetch(`/api/organizer/races/${raceId}/publications?limit=1`, {
        headers: authHeaders,
        cache: "no-store",
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as { state: RacebookPublicationState };
      return [raceId, payload.state] as const;
    })).then((entries) => {
      if (cancelled) return;
      setPublicationStatesByRace(Object.fromEntries(entries.filter((entry): entry is readonly [string, RacebookPublicationState] => entry !== null)));
    });
    return () => { cancelled = true; };
  }, [accessToken, activeEdition?.id, authHeaders, websiteImportExistingRaces]);

  const sanitizeRaceDetailsForSave = (details: RaceFormValues["organizerDetails"]) => ({
    ...details,
    schedule: {
      ...details.schedule,
      shuttleSchedule: null,
    },
  });

  const validateRaceImage = (file: File) => {
    if (!RACE_IMAGE_MIME_TYPES.includes(file.type as (typeof RACE_IMAGE_MIME_TYPES)[number])) {
      showToast("error", "Ajoute une image JPEG, PNG, WebP ou AVIF.");
      return false;
    }
    if (file.size > MAX_RACE_IMAGE_SIZE_BYTES) {
      showToast("error", "Image trop lourde: 5 Mo maximum.");
      return false;
    }
    return true;
  };

  const completion: OrganizerCompletionSummary | null = useMemo(() => {
    if (!eventDraft) return null;
    const activeRaceForCompletion = activeRace ? { ...activeRace, organizerDetails: raceForm.organizerDetails } : null;
    return buildOrganizerCompletion(eventDraft, activeRaceForCompletion, aidStations, stationProducts, {
      aidStations: sidecarLoadedRaceId === activeRace?.id ? aidStations.length : activeRace?.aidStationCount ?? 0,
      startWaves: activeRace?.startWaveCount ?? 0,
      awards: activeRace?.awardCount ?? 0,
      services: activeEdition?.serviceCount ?? 0,
      stationProducts: sidecarLoadedRaceId === activeRace?.id ? stationProducts.length : undefined,
      sponsors:
        sponsorSummary !== null && sponsorSummary.editionId === activeEdition?.id
          ? sponsorSummary.sponsors
          : undefined,
      sponsorClicks:
        sponsorSummary !== null && sponsorSummary.editionId === activeEdition?.id
          ? sponsorSummary.clicks
          : undefined,
      brandingConfigured:
        brandingSummary !== null && brandingSummary.editionId === activeEdition?.id
          ? brandingSummary.configured
          : undefined,
      brandingUnpublished:
        brandingSummary !== null && brandingSummary.editionId === activeEdition?.id
          ? brandingSummary.unpublished
          : undefined,
    }, enabledCompletionModules);
  }, [activeEdition?.id, activeEdition?.serviceCount, activeRace, aidStations, brandingSummary, enabledCompletionModules, eventDraft, raceForm.organizerDetails, sidecarLoadedRaceId, sponsorSummary, stationProducts]);

  useEffect(() => {
    if (!completion) return;
    const available = activeTab === EVENT_TAB_ID ? completion.eventModules : completion.formatModules;
    if (!available.some((module) => module.id === activeModule)) {
      setActiveModule(activeTab === EVENT_TAB_ID ? "event" : "formats");
    }
  }, [activeModule, activeTab, completion]);

  const markDirty = (moduleId: OrganizerModuleId) => {
    if (!activeDirtyScopeKey) return;
    setAutosaveState("idle");
    dirtyRevisionByScopeRef.current[activeDirtyScopeKey] = (dirtyRevisionByScopeRef.current[activeDirtyScopeKey] ?? 0) + 1;
    setDirtyModulesByScope((current) => {
      const nextModules = new Set(current[activeDirtyScopeKey] ?? EMPTY_DIRTY_MODULES);
      nextModules.add(moduleId);
      return { ...current, [activeDirtyScopeKey]: nextModules };
    });
  };

  const clearDirty = (moduleIds: OrganizerModuleId[], expectedRevision?: number) => {
    if (!activeDirtyScopeKey) return;
    setDirtyModulesByScope((current) => {
      if (
        expectedRevision !== undefined &&
        (dirtyRevisionByScopeRef.current[activeDirtyScopeKey] ?? 0) !== expectedRevision
      ) {
        return current;
      }
      const nextModules = new Set(current[activeDirtyScopeKey] ?? EMPTY_DIRTY_MODULES);
      moduleIds.forEach((moduleId) => nextModules.delete(moduleId));
      if (nextModules.size === 0) {
        const remaining = { ...current };
        delete remaining[activeDirtyScopeKey];
        delete dirtyRevisionByScopeRef.current[activeDirtyScopeKey];
        return remaining;
      }
      return { ...current, [activeDirtyScopeKey]: nextModules };
    });
  };

  useEffect(() => {
    if (!hasAnyDirtyChanges) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasAnyDirtyChanges]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!eventUpdatesDialogOpen) {
      setEventUpdateError(null);
      return;
    }
    setEventUpdateError(null);
  }, [eventUpdatesDialogOpen]);

  useEffect(() => {
    if (websiteImportOpen) return;
    websiteImportAbortRef.current?.abort();
    websiteImportAbortRef.current = null;
    setWebsiteImportUploadProgress(null);
    setWebsiteImportWorkflow(null);
    setWebsiteImportFormatDecisions([]);
    setWebsiteImportFieldSelections({});
    setWebsiteImportError(null);
    setWebsiteImportBusyAction(null);
    setWebsiteImportQuota(null);
    setWebsiteImportReadingStarted(false);
    websiteImportExhaustedTrackedRef.current = false;
  }, [websiteImportOpen]);

  // The allowance is read each time the dialog opens, and again after a failed or cancelled
  // analysis (a failure gives its slot back). Unknown allowance: nothing shown, the server decides.
  useEffect(() => {
    if (!websiteImportOpen || !selectedEventId || !accessToken) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/organizer/events/${selectedEventId}/website-import`, {
          method: "POST",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ action: "quota" }),
        });
        const data = (await response.json().catch(() => null)) as { quota?: WebsiteImportQuota } | null;
        if (!controller.signal.aborted) setWebsiteImportQuota(response.ok && data?.quota ? data.quota : null);
      } catch {
        if (!controller.signal.aborted) setWebsiteImportQuota(null);
      }
    })();
    return () => controller.abort();
  }, [accessToken, authHeaders, selectedEventId, websiteImportOpen, websiteImportQuotaRefresh]);

  useEffect(() => {
    // Only when the source step (and its disabled launch) is on screen, not after a third analysis succeeded.
    if (!websiteImportOpen || !selectedEventId || websiteImportWorkflow !== null || websiteImportExhaustedTrackedRef.current) return;
    if (!websiteImportQuota || websiteImportQuota.exempt || websiteImportQuota.remaining > 0) return;
    websiteImportExhaustedTrackedRef.current = true;
    trackWebsiteImportAllowanceExhausted(
      { eventId: selectedEventId, editionYear: selectedEditionYear },
      { trigger: "dialog_opened", limit: websiteImportQuota.limit }
    );
  }, [selectedEditionYear, selectedEventId, websiteImportOpen, websiteImportQuota, websiteImportWorkflow]);

  // Elapsed time of the reading itself (after any document upload): the status changes with it.
  const websiteImportReading = websiteImportBusyAction === "discover" && websiteImportReadingStarted;
  useEffect(() => {
    if (!websiteImportReading) return;
    const startedAt = Date.now();
    setWebsiteImportElapsedSeconds(0);
    const timer = window.setInterval(() => setWebsiteImportElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [websiteImportReading]);
  const websiteImportQuotaLine = describeWebsiteImportQuota(websiteImportQuota);
  const websiteImportWaiting = describeWebsiteImportWaiting(websiteImportElapsedSeconds, {
    hasPages: websiteImportUrl.trim().length > 0 || websiteImportFormatUrls.some((url) => url.trim().length > 0),
    hasDocuments: websiteImportDocuments.length > 0,
  });

  const applyLoadedEvent = useCallback((
    event: OrganizerEventDetail,
    preferredTabId = activeTabRef.current,
    preferredEditionYear = selectedEditionYearRef.current
  ) => {
    const nextEvent = normalizeOrganizerEventDetail(event);
    setEventDetail(nextEvent);
    const groupedRaces = groupRacesBySeries(nextEvent.races);
    const nextEditionYears = getAvailableEditionYears(nextEvent.races, nextEvent.editions ?? []);
    const resolvedEditionYear =
      (preferredEditionYear && nextEditionYears.includes(preferredEditionYear) ? preferredEditionYear : null) ?? nextEditionYears[0] ?? "";
    const resolvedEdition = getEventEdition(nextEvent, resolvedEditionYear);
    const nextEventForm = eventToForm(nextEvent, resolvedEdition);
    setEventForm(nextEventForm);
    setNewRaceForm(createRaceFormFromEventDefaults(nextEventForm));
    setNewRaceImageFile(null);
    setNewRaceGpxFile(null);
    setSelectedEditionYear(resolvedEditionYear);
    if (preferredTabId === EVENT_TAB_ID || preferredTabId === ADD_FORMAT_TAB_ID) {
      setActiveTab(preferredTabId);
    } else {
      const preferredGroupId = groupedRaces.find((group) => group.id === preferredTabId)?.id ?? groupedRaces[0]?.id ?? null;
      setActiveTab(preferredGroupId ?? EVENT_TAB_ID);
    }
  }, []);

  const loadOrganizerData = useCallback(async () => {
    if (!accessToken) return;
    organizerLoadAbortRef.current?.abort();
    const controller = new AbortController();
    organizerLoadAbortRef.current = controller;
    setStatus("loading");
    setError(null);
    try {
      const bootstrapEventId = requestedBootstrapEventIdRef.current;
      requestedBootstrapEventIdRef.current = null;
      const query = bootstrapEventId ? `?eventId=${encodeURIComponent(bootstrapEventId)}` : "";
      let response = await fetch(`/api/organizer/bootstrap${query}`, { headers: authHeaders, cache: "no-store", signal: controller.signal });
      if (bootstrapEventId && response.status === 403) {
        response = await fetch("/api/organizer/bootstrap", { headers: authHeaders, cache: "no-store", signal: controller.signal });
      }
      const data = (await response.json().catch(() => null)) as {
        claims?: ClaimRow[];
        memberships?: MembershipRow[];
        editionRequests?: EditionRequestRow[];
        publicationRequests?: PublicationRequestRow[];
        event?: OrganizerEventDetail | null;
        message?: string;
      } | null;
      if (!response.ok) {
        setError(data?.message ?? "Impossible de charger le compte organisateur.");
        return;
      }
      const nextMemberships = data?.memberships ?? [];
      setClaims(data?.claims ?? []);
      setEditionRequests(data?.editionRequests ?? []);
      setPublicationRequests(data?.publicationRequests ?? []);
      setMemberships(nextMemberships);
      if (data?.event) {
        skipNextEventLoadRef.current = selectedEventIdRef.current === data.event.id ? null : data.event.id;
        applyLoadedEvent(data.event, EVENT_TAB_ID);
      }
      setSelectedEventId((current) => {
        if (data?.event?.id) {
          return data.event.id;
        }
        return current ?? nextMemberships[0]?.event_id ?? null;
      });
    } catch (caught) {
      if (controller.signal.aborted) return;
      console.error("Unable to load organizer data", caught);
      setError("Impossible de charger le compte organisateur.");
    } finally {
      if (organizerLoadAbortRef.current === controller) {
        organizerLoadAbortRef.current = null;
        setStatus("idle");
      }
    }
  }, [accessToken, applyLoadedEvent, authHeaders]);

  useEffect(() => {
    void loadOrganizerData();
    return () => organizerLoadAbortRef.current?.abort();
  }, [loadOrganizerData]);

  const loadEventUpdates = useCallback(async (eventId: string, editionId: string) => {
    if (!accessToken) return;
    eventUpdatesAbortRef.current?.abort();
    const controller = new AbortController();
    eventUpdatesAbortRef.current = controller;
    try {
      const response = await fetch(`/api/organizer/events/${eventId}/updates?editionId=${encodeURIComponent(editionId)}`, { headers: authHeaders, cache: "no-store", signal: controller.signal });
      const data = (await response.json().catch(() => null)) as
        | {
            favoriteCount?: number;
            updates?: OrganizerRaceEventUpdate[];
            message?: string;
          }
        | null;

      if (!response.ok) {
        setEventFavoriteCount(null);
        setEventUpdates([]);
        showToast("error", data?.message ?? "Impossible de charger les mises à jour coureurs.");
        return;
      }

      setEventFavoriteCount(typeof data?.favoriteCount === "number" ? data.favoriteCount : 0);
      setEventUpdates(Array.isArray(data?.updates) ? data.updates : []);
    } catch (caught) {
      if (controller.signal.aborted) return;
      console.error("Unable to load organizer event updates", caught);
      setEventFavoriteCount(null);
      setEventUpdates([]);
      showToast("error", "Impossible de charger les mises à jour coureurs.");
    } finally {
      if (eventUpdatesAbortRef.current === controller) eventUpdatesAbortRef.current = null;
    }
  }, [accessToken, authHeaders, showToast]);

  const loadEvent = useCallback(async (
    eventId: string,
    preferredTabId = activeTabRef.current,
    preferredEditionYear = selectedEditionYearRef.current
  ) => {
    if (!accessToken) return;
    eventLoadAbortRef.current?.abort();
    const controller = new AbortController();
    eventLoadAbortRef.current = controller;
    setStatus("loading");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/events/${eventId}`, { headers: authHeaders, cache: "no-store", signal: controller.signal });
      const data = (await response.json().catch(() => null)) as { event?: OrganizerEventDetail; message?: string } | null;
      if (!response.ok || !data?.event) {
        setError(data?.message ?? "Impossible de charger l'événement.");
        return;
      }
      applyLoadedEvent(data.event, preferredTabId, preferredEditionYear);
    } catch (caught) {
      if (controller.signal.aborted) return;
      console.error("Unable to load organizer event", caught);
      setError("Impossible de charger l'événement.");
    } finally {
      if (eventLoadAbortRef.current === controller) {
        eventLoadAbortRef.current = null;
        setStatus("idle");
      }
    }
  }, [accessToken, applyLoadedEvent, authHeaders]);

  useEffect(() => {
    if (!selectedEventId) return;
    if (skipNextEventLoadRef.current === selectedEventId) {
      skipNextEventLoadRef.current = null;
      return;
    }
    void loadEvent(selectedEventId);
    return () => eventLoadAbortRef.current?.abort();
  }, [loadEvent, selectedEventId]);

  useEffect(() => {
    if (!activeEdition?.id || !accessToken) {
      setModuleSettings(null);
      setModuleSettingsDraft({});
      return;
    }
    const controller = new AbortController();
    const loadModuleSettings = async () => {
      const response = await fetch(`/api/organizer/editions/${activeEdition.id}/module-settings`, {
        headers: authHeaders,
        cache: "no-store",
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => null)) as OrganizerModuleSettingsPayload | { message?: string } | null;
      if (controller.signal.aborted) return;
      if (!response.ok || !data || !("edition" in data)) {
        showToast("error", (data && "message" in data ? data.message : null) ?? "Impossible de charger les sections du Livret coureur.");
        return;
      }
      setModuleSettings(data);
      setModuleSettingsDraft({});
    };
    void loadModuleSettings().catch((caught: unknown) => {
      if (!controller.signal.aborted) {
        console.error("Unable to load organizer module settings", caught);
        showToast("error", "Impossible de charger les sections du Livret coureur.");
      }
    });
    return () => controller.abort();
  }, [accessToken, activeEdition?.id, authHeaders, showToast]);

  const stageModuleSetting = (moduleKey: OrganizerModuleKey, enabled: boolean, persistedEnabled: boolean) => {
    if (!moduleSettings) return;
    const definition = ORGANIZER_MODULES.find((module) => module.key === moduleKey);
    if (!definition) return;
    if (definition.scope === "race" && !activeRace && websiteImportExistingRaces.length === 0) {
      showToast("error", "Ajoute d’abord un format.");
      return;
    }
    if (!enabled && persistedEnabled) {
      showToast("success", "La section sera masquée à l’enregistrement. Ses données resteront conservées.");
    }
    setModuleSettingsDraft((current) => {
      const next = { ...current };
      if (enabled === persistedEnabled) delete next[moduleKey];
      else next[moduleKey] = enabled;
      return next;
    });
  };

  const saveModuleSettings = async ({ setupCompleted = false }: { setupCompleted?: boolean } = {}) => {
    if (!activeEdition?.id || !moduleSettings || moduleSettingsSaving) return;
    const draftEntries = Object.entries(moduleSettingsDraft) as [OrganizerModuleKey, boolean][];
    if (draftEntries.length === 0 && !setupCompleted) {
      setModuleSettingsOpen(false);
      return;
    }

    const updates: Array<{
      scope: "edition" | "race";
      moduleKey: OrganizerModuleKey;
      enabled: boolean;
      raceId?: string;
    }> = [];
    for (const [moduleKey, enabled] of draftEntries) {
      const definition = ORGANIZER_MODULES.find((module) => module.key === moduleKey);
      if (!definition) continue;
      if (definition.scope === "edition") {
        updates.push({ scope: "edition", moduleKey, enabled });
        continue;
      }
      const raceIds = activeRace ? [activeRace.id] : websiteImportExistingRaces.map((race) => race.id);
      updates.push(...raceIds.map((raceId) => ({ scope: "race" as const, moduleKey, enabled, raceId })));
    }

    setModuleSettingsSaving(true);
    try {
      const response = await fetch(`/api/organizer/editions/${activeEdition.id}/module-settings`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          updates,
          ...(setupCompleted ? { setupCompleted: true } : {}),
        }),
      });
      const data = (await response.json().catch(() => null)) as OrganizerModuleSettingsPayload | { message?: string } | null;
      if (!response.ok || !data || !("edition" in data)) {
        if (response.status === 403) openPricingDialog();
        throw new Error((data && "message" in data ? data.message : null) ?? "Impossible de modifier cette section.");
      }
      setModuleSettings(data);
      setModuleSettingsDraft({});
      setModuleSettingsOpen(false);
      showToast("success", draftEntries.length === 0 ? "Configuration enregistrée." : `${draftEntries.length} section${draftEntries.length > 1 ? "s" : ""} mise${draftEntries.length > 1 ? "s" : ""} à jour.`);
    } catch (caught) {
      showToast("error", caught instanceof Error ? caught.message : "Impossible d’enregistrer les sections.");
    } finally {
      setModuleSettingsSaving(false);
    }
  };

  const completeModuleSetup = async () => {
    await saveModuleSettings({ setupCompleted: true });
  };

  const openModuleSettingsDialog = useCallback(() => {
    setModuleSettingsDraft({});
    setModuleSettingsOpen(true);
  }, []);

  const closeModuleSettingsDialog = () => {
    if (moduleSettingsSaving) return;
    if (moduleSettings?.setupCompletedAt === null) {
      void completeModuleSetup();
      return;
    }
    if (Object.keys(moduleSettingsDraft).length > 0) showToast("success", "Modifications de sections annulées.");
    setModuleSettingsDraft({});
    setModuleSettingsOpen(false);
  };

  const completeOrganizerOnboarding = useCallback(async () => {
    const eventId = selectedEventIdRef.current;
    if (!eventId) return;

    const optimisticCompletedAt = new Date().toISOString();
    setOrganizerOnboardingOpen(false);
    setMemberships((current) => current.map((membership) =>
      membership.event_id === eventId && membership.dashboard_onboarding_completed_at === null
        ? { ...membership, dashboard_onboarding_completed_at: optimisticCompletedAt }
        : membership
    ));

    if (isAdmin) return;

    try {
      const response = await fetch(`/api/organizer/events/${eventId}/onboarding`, {
        method: "PATCH",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as { completedAt?: string; message?: string } | null;
      if (!response.ok || !data?.completedAt) {
        throw new Error(data?.message ?? "Impossible de mémoriser la visite guidée.");
      }
      setMemberships((current) => current.map((membership) =>
        membership.event_id === eventId
          ? { ...membership, dashboard_onboarding_completed_at: data.completedAt ?? optimisticCompletedAt }
          : membership
      ));
    } catch (caught) {
      console.error("Unable to save organizer onboarding progress", caught);
      showToast("error", "Guide fermé, mais sa progression n’a pas pu être mémorisée.");
    }
  }, [authHeaders, isAdmin, showToast]);

  const replayOrganizerOnboarding = useCallback(() => {
    setOrganizerOnboardingStep(0);
    setOrganizerOnboardingOpen(true);
  }, []);

  const finishOrganizerOnboarding = useCallback((configureSections: boolean) => {
    void completeOrganizerOnboarding();
    if (!configureSections) return;
    if (!moduleSettings) {
      showToast("error", "Les sections sont encore en cours de chargement.");
      return;
    }
    openModuleSettingsDialog();
  }, [completeOrganizerOnboarding, moduleSettings, openModuleSettingsDialog, showToast]);

  const nextOrganizerOnboardingStep = useCallback(() => {
    if (organizerOnboardingStep < ORGANIZER_ONBOARDING_COPY.steps.length - 1) {
      setOrganizerOnboardingStep((current) => current + 1);
      return;
    }
    finishOrganizerOnboarding(true);
  }, [finishOrganizerOnboarding, organizerOnboardingStep]);

  const closeOrganizerOnboarding = useCallback(() => {
    finishOrganizerOnboarding(false);
  }, [finishOrganizerOnboarding]);

  const previousOrganizerOnboardingStep = useCallback(() => {
    setOrganizerOnboardingStep((current) => Math.max(0, current - 1));
  }, []);

  useEffect(() => {
    if (organizerOnboardingOpen || !shouldOpenOrganizerOnboarding({
      isAdmin,
      status,
      hasCompletion: Boolean(completion),
      loadedEventId: eventDetail?.id ?? null,
      selectedEventId,
      membershipEventId: selectedMembership?.event_id ?? null,
      completedAt: selectedMembership?.dashboard_onboarding_completed_at ?? null,
    })) return;

    setOrganizerOnboardingStep(0);
    setOrganizerOnboardingOpen(true);
  }, [completion, eventDetail, isAdmin, organizerOnboardingOpen, selectedEventId, selectedMembership, status]);

  useEffect(() => {
    if (!selectedEventId || !accessToken || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("organizerPayment") !== "success") return;
    const returnedEditionId = params.get("editionId");
    const targetTier = params.get("targetTier");
    const publishAfterPayment = params.get("publishAfterPayment") === "1";
    if (!returnedEditionId || (targetTier !== "essential" && targetTier !== "complete" && targetTier !== "signature")) return;

    const controller = new AbortController();
    let attempts = 0;
    let retryTimer: number | null = null;
    const refreshEntitlement = async () => {
      attempts += 1;
      const response = await fetch(`/api/organizer/events/${selectedEventId}`, { headers: authHeaders, cache: "no-store", signal: controller.signal });
      const data = (await response.json().catch(() => null)) as { event?: OrganizerEventDetail } | null;
      if (controller.signal.aborted || !response.ok || !data?.event) return;
      const returnedEdition = (data.event.editions ?? []).find((edition) => edition.id === returnedEditionId);
      if (returnedEdition?.entitlement?.status === "active" && returnedEdition.entitlement.tier === targetTier) {
        trackOrganizerPurchaseVerified({ targetTier, editionYear: selectedEditionYear });
        let refreshedEvent = data.event;
        let publishedCount = 0;
        if (publishAfterPayment) {
          const publicationResponse = await fetch(`/api/organizer/editions/${returnedEditionId}/publications`, {
            method: "POST",
            headers: authHeaders,
            signal: controller.signal,
          });
          const publicationData = (await publicationResponse.json().catch(() => null)) as {
            publishedRaceIds?: string[];
          } | null;
          if (publicationResponse.ok && publicationData?.publishedRaceIds?.length) {
            const publishedIds = new Set(publicationData.publishedRaceIds);
            publishedCount = publishedIds.size;
            refreshedEvent = {
              ...refreshedEvent,
              races: refreshedEvent.races.map((race) => publishedIds.has(race.id)
                ? {
                    ...race,
                    is_live: true,
                    racebook_preview_is_visible: true,
                    racebook_is_live: true,
                  }
                : race),
            };
          }
        }
        applyLoadedEvent(refreshedEvent, activeTab, selectedEditionYear);
        showToast(
          "success",
          publishedCount > 0
            ? `L’offre ${ORGANIZER_TIER_LABEL[targetTier]} est active et ${publishedCount} Livret${publishedCount > 1 ? "s coureurs sont publiés" : " coureur est publié"}.`
            : `L’offre ${ORGANIZER_TIER_LABEL[targetTier]} est maintenant active.`
        );
        params.delete("organizerPayment");
        params.delete("targetTier");
        params.delete("publishAfterPayment");
        params.delete("session_id");
        window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
        return;
      }
      if (attempts < 10) {
        retryTimer = window.setTimeout(() => {
          void refreshEntitlement().catch((caught: unknown) => {
            if (!controller.signal.aborted) console.error("Unable to refresh organizer entitlement", caught);
          });
        }, 1_500);
      }
      else showToast("error", "Paiement reçu, activation encore en cours. Recharge la page dans quelques instants.");
    };
    void refreshEntitlement().catch((caught: unknown) => {
      if (!controller.signal.aborted) console.error("Unable to refresh organizer entitlement", caught);
    });
    return () => {
      controller.abort();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [accessToken, activeTab, applyLoadedEvent, authHeaders, selectedEditionYear, selectedEventId, showToast]);

  useEffect(() => {
    if (!eventDetail || !selectedEditionYear) return;
    const edition = getEventEdition(eventDetail, selectedEditionYear);
    if (!edition) return;
    setEventForm((current) => ({
      ...current,
      editionStartDate: edition.start_date,
      editionEndDate: edition.end_date,
    }));
    setNewRaceForm((current) => ({ ...current, raceDate: edition.start_date }));
  }, [eventDetail, selectedEditionYear]);

  useEffect(() => {
    if (!eventUpdatesDialogOpen || !selectedEventId || !activeEdition?.id || !accessToken) return;
    setEventFavoriteCount(null);
    setEventUpdates([]);
    void loadEventUpdates(selectedEventId, activeEdition.id);
    return () => eventUpdatesAbortRef.current?.abort();
  }, [eventUpdatesDialogOpen, selectedEventId, activeEdition?.id, accessToken, loadEventUpdates]);

  const applyRaceSidecars = useCallback((raceId: string, sidecars: OrganizerRaceSidecars, previewOverride: GpxPreview | null) => {
    if (activeRaceIdRef.current !== raceId) return;
    setAidStations(syncAidStationsWithGpxPreview(sidecars.aidStations, previewOverride));
    setRelayPoints(sidecars.relayPoints);
    setSupporterPoints(sidecars.supporterPoints);
    setStationProducts(sidecars.stationProducts);
    setSidecarLoadedRaceId(raceId);
  }, []);

  const loadRaceSidecar = useCallback(async (raceId: string, previewOverride: GpxPreview | null = null) => {
    if (!accessToken) return;
    const cached = readOrganizerRaceSidecarsCache(raceId);
    if (cached) {
      applyRaceSidecars(raceId, cached, previewOverride);
      return;
    }

    let request = sidecarRequestsRef.current.get(raceId);
    if (!request) {
      const requestGeneration = cacheGenerationRef.current;
      request = fetch(`/api/organizer/races/${raceId}/aid-stations`, { headers: authHeaders, cache: "no-store" })
        .then(async (aidResponse) => {
          if (cacheGenerationRef.current !== requestGeneration) return null;
          if (!aidResponse.ok) return null;
          const aidData = (await aidResponse.json()) as { aidStations?: OrganizerAidStationRow[] };
          let relayPoints: RelayPointDraft[] = [];
          let products: StationProduct[] = [];
          const raceModules = moduleSettings?.races[raceId];
          const [relayResponse, productsResponse, supporterResponse] = await Promise.all([
            raceModules?.relay
              ? fetch(`/api/organizer/races/${raceId}/relay-points`, { headers: authHeaders, cache: "no-store" })
              : Promise.resolve(null),
            raceModules?.official_products
              ? fetch(`/api/organizer/races/${raceId}/aid-station-products`, { headers: authHeaders, cache: "no-store" })
              : Promise.resolve(null),
            (raceModules?.supporter_points ?? true)
              ? fetch(`/api/organizer/races/${raceId}/supporter-points`, { headers: authHeaders, cache: "no-store" })
              : Promise.resolve(null),
          ]);
          if (relayResponse) {
            if (!relayResponse.ok) return null;
            const relayData = (await relayResponse.json()) as { relayPoints?: RelayPointDraft[] };
            relayPoints = relayData.relayPoints ?? [];
          }
          if (productsResponse) {
            if (!productsResponse.ok) return null;
            const productsData = (await productsResponse.json()) as { products?: StationProduct[] };
            products = productsData.products ?? [];
          }
          let supporterPoints: SupporterPointDraft[] = [];
          if (supporterResponse) {
            if (!supporterResponse.ok) return null;
            const supporterData = (await supporterResponse.json()) as { supporterPoints?: SupporterPointDraft[] };
            supporterPoints = supporterData.supporterPoints ?? [];
          }
          const sidecars: OrganizerRaceSidecars = {
            aidStations: aidStationRowsToDrafts(aidData.aidStations ?? []),
            relayPoints,
            stationProducts: products,
            supporterPoints,
          };
          if (cacheGenerationRef.current !== requestGeneration) return null;
          writeOrganizerRaceSidecarsCache(raceId, sidecars);
          return sidecars;
        })
        .finally(() => {
          if (sidecarRequestsRef.current.get(raceId) === request) sidecarRequestsRef.current.delete(raceId);
        });
      sidecarRequestsRef.current.set(raceId, request);
    }
    const sidecars = await request;
    if (sidecars) applyRaceSidecars(raceId, sidecars, previewOverride);
  }, [accessToken, applyRaceSidecars, authHeaders, moduleSettings]);

  const loadCatalogProducts = useCallback(async () => {
    if (!accessToken) return;
    const cached = readOrganizerProductCatalogCache();
    if (cached) {
      setCatalogProducts(cached);
      return;
    }
    if (!catalogProductsRequestRef.current) {
      const requestGeneration = cacheGenerationRef.current;
      const request = fetch("/api/products", { headers: authHeaders, cache: "no-store" })
        .then(async (response) => {
          if (cacheGenerationRef.current !== requestGeneration) return null;
          if (!response.ok) return null;
          const data = (await response.json()) as { products?: FuelProduct[] };
          const products = data.products ?? [];
          if (cacheGenerationRef.current !== requestGeneration) return null;
          writeOrganizerProductCatalogCache(products);
          return products;
        })
        .finally(() => {
          if (catalogProductsRequestRef.current === request) catalogProductsRequestRef.current = null;
        });
      catalogProductsRequestRef.current = request;
    }
    const products = await catalogProductsRequestRef.current;
    if (products) setCatalogProducts(products);
  }, [accessToken, authHeaders]);

  const loadRaceGpxPreview = useCallback(async (raceId: string, gpxStoragePath: string) => {
    if (!accessToken) return;
    const cached = readOrganizerGpxPreviewCache(raceId, gpxStoragePath);
    if (cached) {
      if (activeRaceIdRef.current === raceId) {
        setGpxPreview(cached);
        setGpxLoadedRaceKey(`${raceId}:${gpxStoragePath}`);
      }
      return;
    }
    const requestKey = `${raceId}:${gpxStoragePath}`;
    let request = gpxRequestsRef.current.get(requestKey);
    if (!request) {
      const requestGeneration = cacheGenerationRef.current;
      request = fetch(`/api/organizer/races/${raceId}/gpx`, { headers: authHeaders, cache: "no-store" })
        .then(async (response) => {
          if (cacheGenerationRef.current !== requestGeneration) return null;
          if (!response.ok) return null;
          const data = (await response.json().catch(() => null)) as GpxPreview | null;
          const preview = normalizeGpxPreview(data);
          if (preview && cacheGenerationRef.current === requestGeneration) {
            writeOrganizerGpxPreviewCache(raceId, gpxStoragePath, preview);
          }
          return preview;
        })
        .finally(() => {
          if (gpxRequestsRef.current.get(requestKey) === request) gpxRequestsRef.current.delete(requestKey);
        });
      gpxRequestsRef.current.set(requestKey, request);
    }
    try {
      const preview = await request;
      if (activeRaceIdRef.current === raceId) {
        setGpxPreview(preview);
        if (preview) setGpxLoadedRaceKey(`${raceId}:${gpxStoragePath}`);
      }
    } catch (caught) {
      console.error("Unable to load organizer GPX preview", caught);
      if (activeRaceIdRef.current === raceId) setGpxPreview(null);
    }
  }, [accessToken, authHeaders]);

  useEffect(() => {
    const nextRaceId = activeRace?.id ?? null;
    if (resetSidecarsForRaceIdRef.current === nextRaceId) return;
    resetSidecarsForRaceIdRef.current = nextRaceId;

    if (!activeRace) {
      setRaceForm(createEmptyRaceForm());
      setAidStations([]);
      setRelayPoints([]);
      setStationProducts([]);
      setSupporterPoints([]);
      setGpxPreview(null);
      setSidecarLoadedRaceId(null);
      setGpxLoadedRaceKey(null);
      return;
    }
    setAidStations([]);
    setRelayPoints([]);
    setStationProducts([]);
    setSupporterPoints([]);
    setGpxPreview(null);
    setSidecarLoadedRaceId(null);
    setGpxLoadedRaceKey(null);
    setRaceForm(raceToForm(activeRace));
    setExpandedStationKey(null);
  }, [activeRace]);

  useEffect(() => {
    const previousTier = previousActiveTierRef.current;
    previousActiveTierRef.current = activeTier;
    if (!activeRace || previousTier === activeTier || activeTier !== "signature") return;

    invalidateOrganizerRaceSidecarsCache(activeRace.id);
    sidecarRequestsRef.current.delete(activeRace.id);
    setSidecarLoadedRaceId(null);
  }, [activeRace, activeTier]);

  useEffect(() => {
    if (!activeRace) return;
    const needsSidecar = activeModule === "aidStations" || activeModule === "products";
    if (needsSidecar && sidecarLoadedRaceId !== activeRace.id) {
      void loadRaceSidecar(activeRace.id);
    }
    if (needsSidecar && activeRace && moduleSettings?.races[activeRace.id]?.official_products) void loadCatalogProducts();

    const needsGpx = activeModule === "formats" || activeModule === "aidStations";
    if (needsGpx && activeRace.gpx_storage_path && gpxLoadedRaceKey !== `${activeRace.id}:${activeRace.gpx_storage_path}`) {
      void loadRaceGpxPreview(activeRace.id, activeRace.gpx_storage_path);
    }
  }, [activeModule, activeRace, gpxLoadedRaceKey, loadCatalogProducts, loadRaceGpxPreview, loadRaceSidecar, moduleSettings, sidecarLoadedRaceId]);

  useEffect(() => {
    const shiftOneYear = (value?: string | null) => {
      if (!value) return "";
      const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
      if (Number.isNaN(date.getTime())) return "";
      date.setUTCFullYear(date.getUTCFullYear() + 1);
      return date.toISOString().slice(0, 10);
    };
    setNewEditionDate(shiftOneYear(activeEdition?.start_date));
    setNewEditionEndDate(shiftOneYear(activeEdition?.end_date));
    setSponsorSummary(null);
  }, [activeEdition?.id, activeEdition?.start_date, activeEdition?.end_date]);

  useEffect(() => {
    setAidStations((current) => syncAidStationsWithGpxPreview(current, gpxPreview));
  }, [gpxPreview]);

  const saveEvent = async (override?: Partial<EventFormValues>, options: OrganizerSaveOptions = {}) => {
    if (!accessToken || !selectedEventId) return false;
    const candidateForm = { ...eventForm, ...override };
    const nextForm = {
      ...candidateForm,
      organizerDetails: {
        ...candidateForm.organizerDetails,
        instagramUrl: normalizeInstagramUrl(candidateForm.organizerDetails.instagramUrl ?? "") || null,
      },
    };
    const invalidEventMessage = getEventValidationMessage(nextForm);
    if (invalidEventMessage) {
      setError(invalidEventMessage);
      if (!options.background) showToast("error", invalidEventMessage);
      return false;
    }
    const persistedForm = eventDetail
      ? eventToForm(eventDetail, getEventEdition(eventDetail, selectedEditionYear))
      : nextForm;
    const changedFields = getChangedFieldNames(
      {
        name: persistedForm.name,
        location: persistedForm.location,
        edition_start_date: persistedForm.editionStartDate,
        edition_end_date: persistedForm.editionEndDate,
        thumbnail: persistedForm.thumbnailUrl,
        official_website: persistedForm.organizerDetails.officialWebsiteUrl,
        social_links: [persistedForm.organizerDetails.instagramUrl, persistedForm.organizerDetails.facebookUrl],
        emergency_contact: persistedForm.organizerDetails.emergencyContact,
        event_location: persistedForm.organizerDetails.eventLocation,
        equipment: persistedForm.organizerDetails.mandatoryEquipment,
        bib_pickup: persistedForm.organizerDetails.bibPickup,
        access: persistedForm.organizerDetails.access,
        services: persistedForm.organizerDetails.services,
        programme: persistedForm.organizerDetails.programme,
      },
      {
        name: nextForm.name,
        location: nextForm.location,
        edition_start_date: nextForm.editionStartDate,
        edition_end_date: nextForm.editionEndDate,
        thumbnail: nextForm.thumbnailUrl,
        official_website: nextForm.organizerDetails.officialWebsiteUrl,
        social_links: [nextForm.organizerDetails.instagramUrl, nextForm.organizerDetails.facebookUrl],
        emergency_contact: nextForm.organizerDetails.emergencyContact,
        event_location: nextForm.organizerDetails.eventLocation,
        equipment: nextForm.organizerDetails.mandatoryEquipment,
        bib_pickup: nextForm.organizerDetails.bibPickup,
        access: nextForm.organizerDetails.access,
        services: nextForm.organizerDetails.services,
        programme: nextForm.organizerDetails.programme,
      }
    );
    if (!options.background) {
      setStatus("saving");
      setError(null);
    }
    try {
      const response = await fetch(`/api/organizer/events/${selectedEventId}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedEditionYear,
          name: nextForm.name,
          location: nextForm.location,
          editionStartDate: nextForm.editionStartDate,
          editionEndDate: nextForm.editionEndDate,
          thumbnailUrl: nextForm.thumbnailUrl,
          organizerDetails: nextForm.organizerDetails,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        event?: Partial<OrganizerEventDetail> & { id: string };
        edition?: NonNullable<OrganizerEventDetail["editions"]>[number];
        message?: string;
      } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible d'enregistrer l'événement.");
        return false;
      }

      setEventDetail((current) =>
        current?.id === selectedEventId
          ? {
              ...current,
              ...data?.event,
              organizerDetails: data?.event?.organizerDetails ?? nextForm.organizerDetails,
              editions: data?.edition
                ? (current.editions ?? []).map((edition) => (edition.id === data.edition?.id ? data.edition : edition))
                : current.editions,
              races: current.races,
            }
          : current
      );
      if (!options.background) showToast("success", "Événement mis à jour.");
      trackOrganizerEventUpdated({
        eventId: selectedEventId,
        editionYear: selectedEditionYear,
        daysUntilRace: getDaysUntilDate(nextForm.editionStartDate),
        changedFields,
        saveMode: options.background ? "background" : "manual",
      });
      clearDirty(["event", "equipment", "bibPickup", "access", "services"], options.scopeRevision);
      if (options.reloadEvent === true) await loadEvent(selectedEventId, EVENT_TAB_ID);
      return true;
    } finally {
      if (!options.background) setStatus("idle");
    }
  };

  const saveRace = async (override?: Partial<RaceFormValues>, options: OrganizerSaveOptions = {}) => {
    if (!accessToken || !activeRace || !selectedEventId) return false;
    const mergedForm = {
      ...raceForm,
      ...override,
      organizerDetails: sanitizeRaceDetailsForSave(override?.organizerDetails ?? raceForm.organizerDetails),
    };
    const nextForm = { ...mergedForm, seriesName: mergedForm.name };
    const invalidRaceMessage = !nextForm.name.trim()
      ? "Indique le nom du format."
      : !Number.isFinite(nextForm.distanceKm) || nextForm.distanceKm <= 0
        ? "La distance du format doit être supérieure à 0 km."
        : !nextForm.raceDate.trim()
          ? "Indique la date du format."
          : !(nextForm.locationText || eventForm.location).trim()
            ? "Indique le lieu du format."
            : !isValidHttpsUrl(nextForm.externalSiteUrl)
              ? "Le site officiel du format doit commencer par https://."
              : null;
    if (invalidRaceMessage) {
      setError(invalidRaceMessage);
      showToast("error", invalidRaceMessage);
      return false;
    }
    const persistedForm = raceToForm(activeRace);
    const changedFields = getChangedFieldNames(
      {
        name: persistedForm.name,
        distance: persistedForm.distanceKm,
        elevation_gain: persistedForm.elevationGainM,
        elevation_loss: persistedForm.elevationLossM,
        official_website: persistedForm.externalSiteUrl,
        location: persistedForm.locationText,
        race_date: persistedForm.raceDate,
        thumbnail: persistedForm.thumbnailUrl,
        participation_mode: persistedForm.participationMode,
        race_location: persistedForm.organizerDetails.raceLocation,
        schedule: persistedForm.organizerDetails.schedule,
        equipment: persistedForm.organizerDetails.mandatoryEquipment,
        bib_pickup: persistedForm.organizerDetails.bibPickup,
        access: persistedForm.organizerDetails.access,
        runner_info: persistedForm.organizerDetails.runnerInfo,
      },
      {
        name: nextForm.name,
        distance: nextForm.distanceKm,
        elevation_gain: nextForm.elevationGainM,
        elevation_loss: nextForm.elevationLossM,
        official_website: nextForm.externalSiteUrl,
        location: nextForm.locationText,
        race_date: nextForm.raceDate,
        thumbnail: nextForm.thumbnailUrl,
        participation_mode: nextForm.participationMode,
        race_location: nextForm.organizerDetails.raceLocation,
        schedule: nextForm.organizerDetails.schedule,
        equipment: nextForm.organizerDetails.mandatoryEquipment,
        bib_pickup: nextForm.organizerDetails.bibPickup,
        access: nextForm.organizerDetails.access,
        runner_info: nextForm.organizerDetails.runnerInfo,
      }
    );
    if (!options.background) {
      setStatus("saving");
      setError(null);
    }
    try {
      const response = await fetch(`/api/organizer/races/${activeRace.id}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          seriesName: nextForm.seriesName,
          name: nextForm.name,
          distanceKm: nextForm.distanceKm,
          elevationGainM: nextForm.elevationGainM,
          elevationLossM: toNumberOrNull(nextForm.elevationLossM),
          externalSiteUrl: nextForm.externalSiteUrl?.trim() || undefined,
          locationText: nextForm.locationText || eventForm.location,
          raceDate: nextForm.raceDate,
          thumbnailUrl: nextForm.thumbnailUrl,
          participationMode: nextForm.participationMode || undefined,
          organizerDetails: nextForm.organizerDetails,
        }),
      });
      const data = (await response.json().catch(() => null)) as { race?: RaceFormat; message?: string } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible d'enregistrer le format.");
        return false;
      }

      setEventDetail((current) =>
        current?.id === selectedEventId
          ? {
              ...current,
              organizerDetails: current.organizerDetails,
              races: current.races.map((race) =>
                race.id === activeRace.id
                  ? { ...race, ...data?.race, aidStationCount: race.aidStationCount, organizerDetails: data?.race?.organizerDetails ?? nextForm.organizerDetails }
                  : race
              ),
            }
          : current
      );
      if ((data?.race?.participation_mode ?? nextForm.participationMode) === "solo") {
        const cachedSidecars = readOrganizerRaceSidecarsCache(activeRace.id);
        if (cachedSidecars) writeOrganizerRaceSidecarsCache(activeRace.id, { ...cachedSidecars, relayPoints: [] });
        setRelayPoints([]);
      }
      if (!options.background) showToast("success", "Format mis à jour.");
      trackOrganizerRaceUpdated({
        eventId: selectedEventId,
        raceId: activeRace.id,
        editionYear: getRaceEditionYear(activeRace, eventDetail?.editions),
        daysUntilRace: getDaysUntilDate(nextForm.raceDate),
        changedFields,
        saveMode: options.background ? "background" : "manual",
      });
      clearDirty(RACE_DETAILS_MODULE_IDS, options.scopeRevision);
      if (options.reloadEvent === true) {
        await loadEvent(selectedEventId, activeRace.edition_group_id, getRaceEditionYear(activeRace, eventDetail?.editions));
      }
      return true;
    } finally {
      if (!options.background) setStatus("idle");
    }
  };

  const createRace = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken || !selectedEventId) return;
    if (!activeEdition) {
      showToast("error", "Sélectionne une édition avant de créer un format.");
      return;
    }
    if (!newRaceForm.raceDate.trim()) {
      showToast("error", "Ajoute la date de course avant de créer le format.");
      return;
    }
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch("/api/organizer/races", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEventId,
          editionId: activeEdition?.id,
          seriesName: newRaceForm.name,
          name: newRaceForm.name,
          distanceKm: newRaceForm.distanceKm,
          elevationGainM: newRaceForm.elevationGainM,
          elevationLossM: toNumberOrNull(newRaceForm.elevationLossM),
          externalSiteUrl: newRaceForm.externalSiteUrl,
          locationText: newRaceForm.locationText || eventForm.location,
          raceDate: newRaceForm.raceDate,
          thumbnailUrl: newRaceForm.thumbnailUrl,
          participationMode: newRaceForm.participationMode || "solo",
          organizerDetails: sanitizeRaceDetailsForSave(newRaceForm.organizerDetails),
        }),
      });
      const data = (await response.json().catch(() => null)) as { race?: RaceFormat; message?: string } | null;
      if (!response.ok || !data?.race) {
        showToast("error", data?.message ?? "Impossible d'ajouter le format.");
        return;
      }
      const gpxUpload = newRaceGpxFile ? await uploadRaceGpxFile(data.race.id, newRaceGpxFile) : { ok: true };
      const imageUploaded = newRaceImageFile ? await uploadRaceImageFile(data.race.id, newRaceImageFile) : true;
      const createdWithGpx = Boolean(newRaceGpxFile && gpxUpload.ok);
      setNewRaceForm(createEmptyRaceForm());
      setNewRaceImageFile(null);
      setNewRaceGpxFile(null);
      const createdEditionYear = getRaceEditionYear(data.race, eventDetail?.editions);
      trackOrganizerRaceCreated({
        eventId: selectedEventId,
        raceId: data.race.id,
        editionYear: createdEditionYear,
        daysUntilRace: getDaysUntilDate(data.race.race_date ?? newRaceForm.raceDate),
        distanceKm: data.race.distance_km,
        hasGpx: createdWithGpx,
      });
      setSelectedEditionYear(createdEditionYear);
      setActiveTab(data.race.edition_group_id);
      setActiveModule("formats");
      showToast("success", imageUploaded ? "Format ajouté." : "Format ajouté. Réessaie l'image si besoin.");
      await loadEvent(selectedEventId, data.race.edition_group_id, createdEditionYear);
    } finally {
      setStatus("idle");
    }
  };

  const requestNewEdition = async (duplicatePreviousEdition: boolean) => {
    if (!accessToken || !selectedEventId || !selectedEditionYear) return false;
    if (!newEditionDate.trim() || !newEditionEndDate.trim() || newEditionEndDate < newEditionDate) {
      showToast("error", "Ajoute une plage de dates valide pour la nouvelle édition.");
      return false;
    }
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch("/api/organizer/edition-requests", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEventId,
          sourceYear: Number(selectedEditionYear),
          requestedStartDate: newEditionDate,
          requestedEndDate: newEditionEndDate,
          duplicatePreviousEdition,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        edition?: { id: string; edition_year: number; start_date: string; end_date: string };
        races?: Array<{ id: string; edition_group_id: string; race_date?: string | null }>;
        message?: string;
      } | null;
      if (!response.ok || !data?.edition) {
        showToast("error", data?.message ?? "Impossible de creer la nouvelle edition.");
        return false;
      }
      const createdYear = String(data.edition.edition_year);
      const nextActiveTab = duplicatePreviousEdition ? activeTab : EVENT_TAB_ID;
      setSelectedEditionYear(createdYear);
      if (!duplicatePreviousEdition) {
        setActiveTab(EVENT_TAB_ID);
        setActiveModule("event");
      }
      showToast("success", "Nouvelle édition créée en brouillon.");
      await loadEvent(selectedEventId, nextActiveTab, createdYear);
      return true;
    } finally {
      setStatus("idle");
    }
  };

  const uploadRaceGpxFile = async (raceId: string, file: File) => {
    if (!accessToken) return { ok: false };
    setStatus("uploading");
    setError(null);
    try {
      const formData = new FormData();
      formData.append("gpx", file);
      const response = await fetch(`/api/organizer/races/${raceId}/gpx`, { method: "PUT", headers: authHeaders, body: formData });
      const data = (await response.json().catch(() => null)) as
        | (GpxPreview & { race?: RaceFormat; message?: string; appliedAidStationCount?: number })
        | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "GPX invalide ou impossible à importer.");
        return { ok: false };
      }
      if (activeRace?.id === raceId) {
        setGpxPreview(normalizeGpxPreview(data));
      }
      return { ok: true, data };
    } finally {
      setStatus("idle");
    }
  };

  const uploadGpx = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file || !activeRace || !selectedEventId) return;
    try {
      const result = await uploadRaceGpxFile(activeRace.id, file);
      if (!result.ok) return;
      const response = { ok: true } as const;
      const data = result.data ?? null;
      if (!response.ok) {
        showToast("error", data?.message ?? "GPX invalide ou impossible à importer.");
        return;
      }
      const normalizedPreview = normalizeGpxPreview(data);
      setGpxPreview(normalizedPreview);
      if (data?.race?.gpx_storage_path) setGpxLoadedRaceKey(`${activeRace.id}:${data.race.gpx_storage_path}`);
      setRaceForm((current) => applyGpxStatsToRaceForm(current, normalizedPreview?.stats));
      if (data?.race) {
        setEventDetail((current) =>
          current?.id === selectedEventId
            ? {
                ...current,
                races: current.races.map((race) =>
                  race.id === activeRace.id
                    ? { ...race, ...data.race, aidStationCount: race.aidStationCount, organizerDetails: race.organizerDetails }
                    : race
                ),
              }
            : current
        );
      }
      invalidateOrganizerGpxPreviewCache(activeRace.id);
      if (normalizedPreview && data?.race?.gpx_storage_path) {
        writeOrganizerGpxPreviewCache(activeRace.id, data.race.gpx_storage_path, normalizedPreview);
      }
      const detectedCount = data?.detectedAidStations?.length ?? 0;
      const appliedCount = data?.appliedAidStationCount ?? 0;
      showToast(
        "success",
        appliedCount > 0
          ? `GPX importé. ${appliedCount} ravito${appliedCount > 1 ? "s" : ""} créé${appliedCount > 1 ? "s" : ""}.`
          : detectedCount > 0
            ? "GPX importé. Waypoints détectés, ravitos existants préservés."
            : "GPX importé. Les plans existants restent des snapshots."
      );
      if (appliedCount > 0) {
        invalidateOrganizerRaceSidecarsCache(activeRace.id);
        await loadRaceSidecar(activeRace.id, normalizedPreview);
      }
    } finally {
      setStatus("idle");
      event.target.value = "";
    }
  };

  const deleteGpx = async () => {
    if (!activeRace || !selectedEventId || !accessToken) return;

    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/races/${activeRace.id}/gpx`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as { race?: RaceFormat; message?: string } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible de supprimer le GPX.");
        return;
      }

      const organizerDetails = {
        ...raceForm.organizerDetails,
        gpxDisplay: { showRoute: false, showElevationProfile: false, allowDownload: false },
      };
      setRaceForm((current) => ({ ...current, organizerDetails }));
      setEventDetail((current) =>
        current?.id === selectedEventId
          ? {
              ...current,
              races: current.races.map((race) =>
                race.id === activeRace.id
                  ? {
                      ...race,
                      ...(data?.race ?? {}),
                      gpx_storage_path: null,
                      aidStationCount: race.aidStationCount,
                      organizerDetails,
                    }
                  : race
              ),
            }
          : current
      );
      setGpxPreview(null);
      setGpxLoadedRaceKey(null);
      invalidateOrganizerGpxPreviewCache(activeRace.id);
      showToast("success", "GPX supprimé. Les ravitaillements et les métriques ont été conservés.");
    } finally {
      setStatus("idle");
    }
  };

  const uploadEventImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file || !accessToken || !selectedEventId) return;
    if (file.type !== "image/png") {
      showToast("error", "Ajoute une image PNG.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_EVENT_IMAGE_SIZE_BYTES) {
      showToast("error", "Image trop lourde: 5 Mo maximum.");
      event.target.value = "";
      return;
    }
    setStatus("uploading");
    setError(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      if (selectedEditionYear) formData.append("selectedEditionYear", selectedEditionYear);
      const response = await fetch(`/api/organizer/events/${selectedEventId}/image`, { method: "PUT", headers: authHeaders, body: formData });
      const data = (await response.json().catch(() => null)) as { thumbnailUrl?: string; message?: string } | null;
      if (!response.ok || !data?.thumbnailUrl) {
        showToast("error", data?.message ?? "Impossible d'envoyer l'image.");
        return;
      }
      setEventForm((current) => ({ ...current, thumbnailUrl: data.thumbnailUrl ?? current.thumbnailUrl }));
      setEventDetail((current) =>
        current?.id === selectedEventId ? { ...current, thumbnail_url: data.thumbnailUrl ?? current.thumbnail_url } : current
      );
      showToast("success", "Image événement mise à jour.");
    } finally {
      setStatus("idle");
      event.target.value = "";
    }
  };

  const uploadRaceImageFile = async (raceId: string, file: File) => {
    if (!accessToken) return null;
    if (!validateRaceImage(file)) return null;

    setStatus("uploading");
    setError(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const response = await fetch(`/api/organizer/races/${raceId}/image`, { method: "PUT", headers: authHeaders, body: formData });
      const data = (await response.json().catch(() => null)) as { thumbnailUrl?: string; message?: string } | null;
      if (!response.ok || !data?.thumbnailUrl) {
        showToast("error", data?.message ?? "Impossible d'envoyer l'image du format.");
        return false;
      }
      if (activeRace?.id === raceId) {
        setRaceForm((current) => ({ ...current, thumbnailUrl: data.thumbnailUrl ?? current.thumbnailUrl }));
      }
      return data.thumbnailUrl;
    } finally {
      setStatus("idle");
    }
  };

  const uploadRaceImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file || !activeRace || !selectedEventId) return;
    try {
      const thumbnailUrl = await uploadRaceImageFile(activeRace.id, file);
      if (!thumbnailUrl) return;
      setEventDetail((current) =>
        current?.id === selectedEventId
          ? {
              ...current,
              races: current.races.map((race) => (race.id === activeRace.id ? { ...race, thumbnail_url: thumbnailUrl } : race)),
            }
          : current
      );
      showToast("success", "Image du format mise à jour.");
    } finally {
      event.target.value = "";
    }
  };

  const selectNewRaceImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!validateRaceImage(file)) {
      event.target.value = "";
      return;
    }
    setNewRaceImageFile(file);
    event.target.value = "";
  };

  const selectNewRaceGpx = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const isGpxFile = file.name.toLowerCase().endsWith(".gpx") || file.type === "application/gpx+xml";
    if (!isGpxFile) {
      showToast("error", "Ajoute un fichier GPX valide.");
      event.target.value = "";
      return;
    }
    try {
      const parsed = parseGpx(await file.text());
      const cumulativeTotals = buildCumulativeElevationTotals(parsed.points);
      const detectedAidStations =
        parsed.pointSource !== "waypoint" && parsed.waypoints.length > 0
          ? normalizeImportedWaypoints(parsed.points, parsed.waypoints).aidStations.map((station) => ({
              name: station.name,
              distanceKm: station.distanceKm,
            }))
          : [];
      setNewRaceForm((current) => applyGpxStatsToRaceForm(current, parsed.stats));
      setGpxPreview({
        stats: parsed.stats,
        elevationProfile: parsed.points.map((point, index) => {
          const totals = cumulativeTotals[index];
          return {
            distanceKm: point.distKmCum,
            elevationM: point.ele ?? 0,
            lat: point.lat,
            lon: point.lng,
            cumulativeGainM: totals?.cumulativeGainM ?? 0,
            cumulativeLossM: totals?.cumulativeLossM ?? 0,
          };
        }),
        detectedAidStations,
      });
      setNewRaceGpxFile(file);
      showToast("success", "GPX analysé. Distance et dénivelés préremplis.");
    } catch (error) {
      const message =
        error instanceof GpxParseError ? error.message : error instanceof Error ? error.message : "Impossible de lire le GPX.";
      showToast("error", message);
    } finally {
      event.target.value = "";
    }
  };

  const deleteActiveRace = async () => {
    if (!accessToken || !activeRace || !selectedEventId) return;

    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/races/${activeRace.id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible de supprimer la course.");
        return;
      }
      invalidateOrganizerRaceDataCache(activeRace.id);
      setEventDetail((current) =>
        current?.id === selectedEventId ? { ...current, races: current.races.filter((race) => race.id !== activeRace.id) } : current
      );
      setActiveTab(EVENT_TAB_ID);
      setActiveModule("event");
      showToast("success", "Course supprimée.");
    } finally {
      setStatus("idle");
    }
  };

  const deleteSelectedEvent = async () => {
    if (!accessToken || !selectedEventId) return false;

    const deletedEventId = selectedEventId;
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/events/${deletedEventId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible de supprimer la course.");
        return false;
      }

      const nextMemberships = memberships.filter((membership) => membership.event_id !== deletedEventId);
      for (const race of eventDetail?.races ?? []) invalidateOrganizerRaceDataCache(race.id);
      setMemberships(nextMemberships);
      setSelectedEventId(nextMemberships[0]?.event_id ?? null);
      setEventDetail(null);
      setActiveTab(EVENT_TAB_ID);
      setActiveModule("event");
      setDirtyModulesByScope({});
      dirtyRevisionByScopeRef.current = {};
      showToast("success", "Course supprimée définitivement.");
      await loadOrganizerData();
      return true;
    } catch (caught) {
      console.error("Unable to delete organizer event", caught);
      showToast("error", "Impossible de supprimer la course.");
      return false;
    } finally {
      setStatus("idle");
    }
  };

  const saveAidStations = async (options: OrganizerSaveOptions = {}) => {
    if (!accessToken || !activeRace) return false;
    if (!options.background) {
      setStatus("saving");
      setError(null);
    }
    try {
      const raceModules = moduleSettings?.races[activeRace.id];
      let savedAidStations = aidStations;
      if (raceModules?.aid_stations ?? true) {
        const response = await fetch(`/api/organizer/races/${activeRace.id}/aid-stations`, {
          method: "PUT",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({ aidStations }),
        });
        const data = (await response.json().catch(() => null)) as { aidStations?: OrganizerAidStationRow[]; message?: string } | null;
        if (!response.ok) {
          showToast("error", data?.message ?? "Impossible d'enregistrer les ravitos.");
          return false;
        }
        savedAidStations = aidStationRowsToDrafts(data?.aidStations ?? []);
      }
      let savedRelayPoints: RelayPointDraft[] = [];
      if (raceModules?.relay) {
        const relayResponse = await fetch(`/api/organizer/races/${activeRace.id}/relay-points`, {
          method: "PUT",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({ relayPoints }),
        });
        const relayData = (await relayResponse.json().catch(() => null)) as { relayPoints?: RelayPointDraft[]; message?: string } | null;
        if (!relayResponse.ok) {
          showToast("error", relayData?.message ?? "Impossible d'enregistrer les points de relais.");
          return false;
        }
        savedRelayPoints = relayData?.relayPoints ?? [];
      }
      let savedSupporterPoints = supporterPoints;
      if (raceModules?.supporter_points ?? true) {
        const supporterResponse = await fetch(`/api/organizer/races/${activeRace.id}/supporter-points`, {
          method: "PUT",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({ supporterPoints }),
        });
        const supporterData = (await supporterResponse.json().catch(() => null)) as { supporterPoints?: SupporterPointDraft[]; message?: string } | null;
        if (!supporterResponse.ok) {
          showToast("error", supporterData?.message ?? "Impossible d'enregistrer les points supporters.");
          return false;
        }
        savedSupporterPoints = supporterData?.supporterPoints ?? [];
      }
      setEventDetail((current) =>
        current?.id === selectedEventId
          ? {
              ...current,
              races: current.races.map((race) =>
                race.id === activeRace.id ? { ...race, aidStationCount: aidStations.length } : race
              ),
            }
          : current
      );
      if (!options.background) showToast("success", "Points de course mis à jour.");
      const savedStationIds = new Set(savedAidStations.map((station) => station.id).filter(Boolean));
      const sidecars: OrganizerRaceSidecars = {
        aidStations: savedAidStations,
        relayPoints: savedRelayPoints,
        stationProducts: stationProducts.filter((link) => savedStationIds.has(link.aidStationId)),
        supporterPoints: savedSupporterPoints,
      };
      writeOrganizerRaceSidecarsCache(activeRace.id, sidecars);
      applyRaceSidecars(activeRace.id, sidecars, gpxPreview);
      trackOrganizerRaceUpdated({
        eventId: selectedEventId ?? "",
        raceId: activeRace.id,
        editionYear: getRaceEditionYear(activeRace, eventDetail?.editions),
        daysUntilRace: getDaysUntilDate(activeRace.race_date),
        changedFields: [
          ...(raceModules?.aid_stations ?? true ? ["aid_stations"] : []),
          ...(raceModules?.supporter_points ?? true ? ["supporter_points"] : []),
        ],
        saveMode: options.background ? "background" : "manual",
      });
      clearDirty(["aidStations"], options.scopeRevision);
      return true;
    } finally {
      if (!options.background) setStatus("idle");
    }
  };

  const replaceStationProducts = async (aidStationId: string, products: Array<{ productId: string; notes?: string | null }>) => {
    if (!accessToken || !activeRace) return false;
    const response = await fetch(`/api/organizer/races/${activeRace.id}/aid-station-products`, {
      method: "PUT",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ aidStationId, products }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      showToast("error", data?.message ?? "Impossible de mettre à jour les produits.");
      return false;
    }
    const data = (await response.json().catch(() => null)) as { products?: StationProduct[] } | null;
    const currentSidecars = readOrganizerRaceSidecarsCache(activeRace.id) ?? { aidStations, relayPoints, stationProducts, supporterPoints };
    const productsById = new Map([
      ...catalogProducts.map((product) => [product.id, product] as const),
      ...currentSidecars.stationProducts.flatMap((link) => (link.product ? [[link.productId, link.product] as const] : [])),
    ]);
    const replacement = (data?.products ?? []).map((link) => ({ ...link, product: productsById.get(link.productId) ?? null }));
    const sidecars = {
      ...currentSidecars,
      stationProducts: [
        ...currentSidecars.stationProducts.filter((link) => link.aidStationId !== aidStationId),
        ...replacement,
      ],
    };
    writeOrganizerRaceSidecarsCache(activeRace.id, sidecars);
    applyRaceSidecars(activeRace.id, sidecars, gpxPreview);
    return true;
  };

  const attachCatalogProduct = async (aidStationId: string, productId: string) => {
    if (!productId) return;
    const selectedProduct = catalogProducts.find((product) => product.id === productId);
    if (!selectedProduct) {
      showToast("error", "Produit introuvable dans le catalogue.");
      return;
    }
    const current = stationProducts.filter((link) => link.aidStationId === aidStationId).map((link) => ({ productId: link.productId, notes: link.notes ?? undefined }));
    if (current.some((link) => link.productId === productId)) return;
    const updated = await replaceStationProducts(aidStationId, [...current, { productId }]);
    if (updated) {
      setProductPickerStationId(null);
      setProductSearch("");
    }
  };

  const removeStationProduct = async (aidStationId: string, productId: string) => {
    const next = stationProducts
      .filter((link) => link.aidStationId === aidStationId && link.productId !== productId)
      .map((link) => ({ productId: link.productId, notes: link.notes ?? undefined }));
    await replaceStationProducts(aidStationId, next);
  };

  const createStationProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken || !activeRace || !productStationId) return;
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/races/${activeRace.id}/aid-station-products`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          aidStationId: productStationId,
          notes: productForm.notes,
          product: productForm,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        product?: FuelProduct;
        stationProduct?: StationProduct;
        message?: string;
      } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible de créer le produit.");
        return;
      }
      if (data?.product && data.stationProduct) {
        const currentSidecars = readOrganizerRaceSidecarsCache(activeRace.id) ?? { aidStations, relayPoints, stationProducts, supporterPoints };
        const sidecars = {
          ...currentSidecars,
          stationProducts: [...currentSidecars.stationProducts, { ...data.stationProduct, product: data.product }],
        };
        writeOrganizerRaceSidecarsCache(activeRace.id, sidecars);
        applyRaceSidecars(activeRace.id, sidecars, gpxPreview);
      } else {
        invalidateOrganizerRaceSidecarsCache(activeRace.id);
      }
      setProductForm(emptyProductForm);
      showToast("success", "Produit créé pour ce ravito.");
    } finally {
      setStatus("idle");
    }
  };

  const saveAllDirty = async (options: OrganizerSaveOptions = {}) => {
    if (currentScopeDirtyModules.size === 0) return true;
    const scopedOptions = {
      ...options,
      scopeRevision:
        options.scopeRevision ?? (activeDirtyScopeKey ? dirtyRevisionByScopeRef.current[activeDirtyScopeKey] ?? 0 : undefined),
    };
    if (activeTab === EVENT_TAB_ID || !activeRace) {
      const eventDirty = ["event", "equipment", "bibPickup", "access", "services"].some((moduleId) =>
        currentScopeDirtyModules.has(moduleId as OrganizerModuleId)
      );
      if (!eventDirty) return true;
      return await saveEvent(undefined, scopedOptions);
    }
    if (!selectedEventId) return false;
    const savePlan = buildOrganizerFormatSavePlan(currentScopeDirtyModules);
    if (savePlan.saveAidStations && !activeRaceSidecarsReady) return false;
    if (savePlan.saveRaceDetails) {
      const ok = await saveRace(undefined, scopedOptions);
      if (!ok) return false;
    }
    if (savePlan.saveAidStations) {
      const ok = await saveAidStations(scopedOptions);
      if (!ok) return false;
      return true;
    }
    return true;
  };

  const saveBeforeNavigation = async () => {
    const saved = await saveAllDirty();
    if (!saved) {
      showToast("error", "Impossible d'enregistrer les modifications en cours.");
      return false;
    }
    return true;
  };

  const saveCurrentScopeInBackground = () => {
    if (!activeDirtyScopeKey || currentScopeDirtyModules.size === 0) return;
    if (activeTab === EVENT_TAB_ID || !activeRace) {
      const invalidEventMessage = getEventValidationMessage(eventForm);
      if (invalidEventMessage) {
        setError(invalidEventMessage);
        return;
      }
      setError(null);
    }
    const scopeKey = activeDirtyScopeKey;
    const scopeRevision = dirtyRevisionByScopeRef.current[scopeKey] ?? 0;
    const previousSave = backgroundSaveQueuesRef.current[scopeKey] ?? Promise.resolve(true);
    const pendingSave = previousSave
      .catch(() => false)
      .then(() => saveAllDirty({ background: true, reloadEvent: false, scopeRevision }));
    backgroundSaveQueuesRef.current[scopeKey] = pendingSave;
    setPendingRevisionByScope((current) => ({ ...current, [scopeKey]: scopeRevision }));
    setAutosaveState("saving");

    void pendingSave
      .then((saved) => {
        if (saved) {
          setAutosaveState("saved");
          setLastAutosavedAt(new Date());
          return;
        }
        setAutosaveState("error");
        showToast("error", "La sauvegarde automatique a échoué.");
      })
      .catch((caught) => {
        console.error("Unable to autosave organizer scope in background", caught);
        setAutosaveState("error");
        showToast("error", "La sauvegarde automatique a échoué.");
      })
      .finally(() => {
        if (backgroundSaveQueuesRef.current[scopeKey] === pendingSave) {
          delete backgroundSaveQueuesRef.current[scopeKey];
          setPendingRevisionByScope((current) => {
            if (current[scopeKey] !== scopeRevision) return current;
            const remaining = { ...current };
            delete remaining[scopeKey];
            return remaining;
          });
        }
      });
  };
  saveCurrentScopeInBackgroundRef.current = saveCurrentScopeInBackground;

  useEffect(() => {
    if (!hasDirtyChanges || currentScopeIsSaving || !currentScopeSidecarsReady || autosaveState === "error") return;
    const timer = window.setTimeout(() => saveCurrentScopeInBackgroundRef.current(), 800);
    return () => window.clearTimeout(timer);
  }, [autosaveState, currentScopeIsSaving, currentScopeRevision, currentScopeSidecarsReady, hasDirtyChanges]);

  const updateEventForm = (next: Partial<EventFormValues>, moduleId: OrganizerModuleId = "event") => {
    setEventForm((current) => ({ ...current, ...next }));
    markDirty(moduleId);
  };

  const updateEventDetails = (nextDetails: OrganizerEventDetails, moduleId: OrganizerModuleId) => {
    setEventForm((current) => ({ ...current, organizerDetails: nextDetails }));
    markDirty(moduleId);
  };

  const updateRaceForm = (next: Partial<RaceFormValues>, moduleId: OrganizerModuleId = "formats") => {
    setRaceForm((current) => ({ ...current, ...next }));
    if (next.participationMode === "solo") setRelayPoints([]);
    markDirty(moduleId);
  };

  const setEditionVisibility = async (isVisible: boolean) => {
    if (!accessToken || !selectedEventId || !activeEdition) return false;
    if (!(await saveBeforeNavigation())) return false;

    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/editions/${activeEdition.id}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible }),
      });
      const data = (await response.json().catch(() => null)) as {
        edition?: { id: string; is_visible: boolean };
        message?: string;
      } | null;
      if (!response.ok || !data?.edition) {
        showToast("error", data?.message ?? "Impossible de modifier la visibilité de l’édition.");
        return false;
      }

      const editionId = activeEdition.id;
      setEventDetail((current) => current?.id === selectedEventId
        ? {
            ...current,
            editions: (current.editions ?? []).map((edition) =>
              edition.id === editionId ? { ...edition, is_visible: isVisible } : edition
            ),
            races: current.races.map((race) =>
              race.edition_id === editionId
                ? {
                    ...race,
                    is_live: isVisible ? race.is_live : false,
                    racebook_is_live: isVisible ? race.racebook_is_live : false,
                  }
                : race
            ),
          }
        : current
      );
      showToast(
        "success",
        isVisible
          ? "Édition visible. Les Livrets coureurs restent masqués jusqu’à leur republication."
          : "Édition et Livrets coureurs associés masqués."
      );
      return true;
    } catch (caught) {
      console.error("Unable to update organizer edition visibility", caught);
      showToast("error", "Impossible de modifier la visibilité de l’édition.");
      return false;
    } finally {
      setStatus("idle");
    }
  };

  const deleteSelectedEdition = async () => {
    if (!accessToken || !selectedEventId || !activeEdition) return false;

    const deletedEditionId = activeEdition.id;
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/editions/${deletedEditionId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as {
        selectedEditionYear?: number;
        message?: string;
      } | null;
      if (!response.ok || !data?.selectedEditionYear) {
        showToast("error", data?.message ?? "Impossible de supprimer l’édition.");
        return false;
      }

      const deletedRaceIds = (eventDetail?.races ?? [])
        .filter((race) => race.edition_id === deletedEditionId)
        .map((race) => race.id);
      for (const raceId of deletedRaceIds) invalidateOrganizerRaceDataCache(raceId);
      const nextYear = String(data.selectedEditionYear);
      setSelectedEditionYear(nextYear);
      setActiveTab(EVENT_TAB_ID);
      setActiveModule("event");
      setDirtyModulesByScope({});
      dirtyRevisionByScopeRef.current = {};
      showToast("success", "Édition et formats associés supprimés définitivement.");
      await loadEvent(selectedEventId, EVENT_TAB_ID, nextYear);
      return true;
    } catch (caught) {
      console.error("Unable to delete organizer edition", caught);
      showToast("error", "Impossible de supprimer l’édition.");
      return false;
    } finally {
      setStatus("idle");
    }
  };

  const updateAidStation = (index: number, station: AidStationDraft) => {
    const syncedStation = syncAidStationWithGpxPreview(station, gpxPreview);
    setAidStations((current) =>
      sortAidStationsByDistance(current.map((item, stationIndex) => (stationIndex === index ? syncedStation : item)))
    );
    if (syncedStation.id) {
      setRelayPoints((current) => current.map((point) =>
        point.raceAidStationId === syncedStation.id
          ? { ...point, name: syncedStation.name, distanceKm: syncedStation.distanceKm }
          : point
      ));
    }
    markDirty("aidStations");
  };

  const handleTabChange = (nextTab: string) => {
    if (nextTab === activeTab) return;
    saveCurrentScopeInBackground();
    if (nextTab === ADD_FORMAT_TAB_ID) {
      setNewRaceForm(createRaceFormFromEventDefaults(eventForm));
    }
    setActiveTab(nextTab);
    setActiveModule((currentModule) => getModuleForTab(nextTab, currentModule));
  };

  const fieldSearch = useMemo(() => buildOrganizerFieldSearch({
    eventTabId: EVENT_TAB_ID,
    eventModules: enabledCompletionModules.event,
    formats: workspaceRaceSeriesGroups.flatMap((group) => {
      const race = group.races.find((candidate) =>
        candidate.edition_id === activeEdition?.id || getRaceEditionYearValue(candidate.race_date) === selectedEditionYear
      );
      return race ? [{ tabId: group.id, name: group.seriesName || race.name, modules: enabledCompletionModules.races[race.id] ?? new Set<OrganizerModuleId>() }] : [];
    }),
    activeFormat: activeSeries && activeRace && sidecarLoadedRaceId === activeRace.id
      ? {
        tabId: activeSeries.id,
        name: activeSeries.seriesName || activeRace.name,
        stations: aidStations.map((station, index) => ({ key: station.id ?? `new-${index}`, name: station.name, distanceKm: station.distanceKm })),
      }
      : null,
  }), [activeEdition?.id, activeRace, activeSeries, aidStations, enabledCompletionModules, selectedEditionYear, sidecarLoadedRaceId, workspaceRaceSeriesGroups]);

  const fieldSearchAvailable = dashboardView === "content" && Boolean(completion);
  const openFieldSearch = useCallback(() => {
    if (!fieldSearchAvailable) return;
    setFieldSearchQuery("");
    setFieldSearchOpen(true);
  }, [fieldSearchAvailable]);
  useCommandPaletteShortcut(openFieldSearch);

  const changeFieldSearchOpen = (open: boolean) => {
    if (!open && fieldSearchQuery.trim() && filterCommandItems(fieldSearch.items, fieldSearchQuery).length === 0) {
      trackOrganizerFieldSearchNoResult({ queryLength: fieldSearchQuery.trim().length, editionYear: selectedEditionYear });
    }
    setFieldSearchOpen(open);
  };

  const navigateToField = (item: CommandItem) => {
    const target = fieldSearch.targets.get(item.id);
    if (!target) return;
    trackOrganizerFieldSearchSelected({ fieldKey: target.fieldKey, module: target.module, editionYear: selectedEditionYear });
    if (target.tabId !== activeTab) {
      handleTabChange(target.tabId);
      setActiveModule(target.module);
    } else if (target.module !== activeModule) {
      saveCurrentScopeInBackground();
      setActiveModule(target.module);
    }
    setPendingFieldTarget({ ...target });
  };

  useEffect(() => {
    if (!pendingFieldTarget) return;
    // Wait until the tab and module switch has rendered the target editor.
    if (pendingFieldTarget.tabId !== activeTab || pendingFieldTarget.module !== activeModule) return;
    return waitAndRevealOrganizerField(pendingFieldTarget, () => setPendingFieldTarget(null));
  }, [activeModule, activeTab, pendingFieldTarget]);

  const requestPublication = () => {
    const hasPublishableFormat = (eventDetail?.races ?? []).some((race) => {
      if (getRaceEditionYear(race, eventDetail?.editions) !== selectedEditionYear) return false;
      const isActiveRace = race.id === activeRace?.id;
      const name = isActiveRace ? raceForm.name : race.name;
      const raceDate = isActiveRace ? raceForm.raceDate : race.race_date;
      const distanceKm = isActiveRace ? raceForm.distanceKm : race.distance_km;
      const location = isActiveRace ? raceForm.locationText || eventForm.location : race.location_text || eventForm.location;
      return Boolean(name.trim() && raceDate?.trim() && location.trim() && distanceKm > 0);
    });
    if (!hasPublishableFormat) {
      showToast("error", "Complète au moins un format : nom, date, lieu et distance.");
      if (activeRace) {
        setActiveTab(activeRace.edition_group_id);
        setActiveModule("formats");
      }
      return;
    }
    if (!shouldOpenPublicationOffer(activeTier)) {
      void publishEditionRacebooks();
      return;
    }
    openPricingDialog("publication");
  };

  const openPricingDialog = (intent: OrganizerPricingIntent = "upgrade") => {
    const editionId =
      activeEdition?.id ??
      activeRace?.edition_id ??
      eventDetail?.races.find((race) =>
        getRaceEditionYear(race, eventDetail.editions ?? []) === selectedEditionYear
      )?.edition_id ??
      null;
    const context = selectedEventId && editionId
      ? {
          eventId: selectedEventId,
          eventName: eventForm.name || eventDetail?.name || "Événement",
          editionId,
          editionYear: selectedEditionYear,
          tier: activeTier,
        }
      : null;

    setPricingIntent(intent);
    setPricingContext(context);
    setCheckoutError(
      context
        ? null
        : "Impossible d’identifier l’édition sélectionnée. Recharge la page puis réessaie."
    );
    setPricingDialogOpen(true);
    if (context) {
      trackOrganizerOfferViewed({ currentTier: context.tier, editionYear: context.editionYear });
    }
  };

  const startCheckout = async (targetTier: Exclude<OrganizerTier, "visibility">) => {
    if (checkoutTarget !== null) return;
    setCheckoutTarget(targetTier);
    setCheckoutError(null);
    setError(null);
    try {
      if (!accessToken) {
        const message = "Ta session a expiré. Reconnecte-toi avant de lancer le paiement.";
        setCheckoutError(message);
        showToast("error", message);
        return;
      }
      if (!pricingContext) {
        const message = "Impossible d’identifier l’événement et l’édition à facturer. Recharge la page puis réessaie.";
        setCheckoutError(message);
        showToast("error", message);
        return;
      }
      if (!(await saveBeforeNavigation())) {
        setCheckoutError("Le paiement n’a pas été lancé car les modifications en cours n’ont pas pu être enregistrées.");
        return;
      }
      const response = await fetch("/api/organizer/publication-checkout", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: pricingContext.eventId,
          editionId: pricingContext.editionId,
          targetTier,
          publishAfterPayment: pricingIntent === "publication",
        }),
      });
      const data = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
      if (!response.ok || !data?.url) {
        const message = data?.message ?? "Impossible d’ouvrir le paiement Stripe.";
        setCheckoutError(message);
        showToast("error", message);
        return;
      }
      trackOrganizerCheckoutStarted({
        currentTier: pricingContext.tier,
        targetTier,
        editionYear: pricingContext.editionYear,
      });
      window.location.assign(data.url);
    } catch (caught) {
      console.error("Unable to start organizer checkout", caught);
      const message = caught instanceof Error && caught.message
        ? caught.message
        : "Impossible de joindre le service de paiement. Vérifie ta connexion puis réessaie.";
      setCheckoutError(message);
      showToast("error", message);
    } finally {
      setCheckoutTarget(null);
    }
  };

  const setRacebookVisibility = async (raceId: string, visibility: RacebookVisibilityState) => {
    if (shouldSaveActiveRaceBeforeRacebookChange(activeRace?.id, raceId) && !(await saveBeforeNavigation())) return;
    if (!accessToken || !selectedEventId) return;

    if (visibility === "public" && activeTier === "visibility") {
      openPricingDialog("publication");
      return;
    }

    if (visibility === "public") {
      await publishRaceRacebook(raceId, true);
      return;
    }

    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/races/${raceId}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          racebookPreviewIsVisible: visibility !== "hidden",
          racebookIsLive: false,
        }),
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        showToast("error", data?.message ?? "Impossible de modifier la visibilité de ce format.");
        return;
      }

      setEventDetail((current) =>
        current?.id === selectedEventId
          ? {
              ...current,
              races: current.races.map((race) => race.id === raceId
                ? {
                    ...race,
                    is_live: false,
                    racebook_preview_is_visible: visibility !== "hidden",
                    racebook_is_live: false,
                  }
                : race),
            }
          : current
      );
      showToast(
        "success",
        visibility === "private"
          ? "Course et Livret coureur visibles uniquement par les organisateurs."
          : "Format masqué du catalogue mobile."
      );
    } catch (caught) {
      console.error("Unable to update organizer Racebook visibility", caught);
      showToast("error", "Impossible de modifier la visibilité de ce format.");
    } finally {
      setStatus("idle");
    }
  };

  const submitEventUpdate = async () => {
    if (!selectedEventId || !activeEdition?.id || !accessToken) return;

    const message = eventUpdateMessage.trim();
    if (!message) {
      setEventUpdateError("Ajoute un message avant l'envoi.");
      return;
    }
    if (message.length > MAX_UPDATE_MESSAGE_LENGTH) {
      setEventUpdateError(`Le message doit rester sous ${MAX_UPDATE_MESSAGE_LENGTH} caractères.`);
      return;
    }

    setEventUpdateSending(true);
    setEventUpdateError(null);
    try {
      const response = await fetch(`/api/organizer/events/${selectedEventId}/updates`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ message, raceId: eventUpdateRaceId, editionId: activeEdition?.id }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            update?: OrganizerRaceEventUpdate;
            delivery?: { totalCandidateCount?: number; sentCount?: number; skippedDuplicateCount?: number };
            message?: string;
          }
        | null;

      if (!response.ok) {
        setEventUpdateError(data?.message ?? "Impossible d'envoyer la notification.");
        return;
      }

      const sentCount = data?.delivery?.sentCount ?? 0;
      showToast("success", sentCount > 0 ? `Notification envoyée à ${sentCount} ${sentCount === 1 ? "coureur" : "coureurs"}.` : "Mise à jour publiée.");
      setEventUpdateMessage("");
      setEventUpdateRaceId(null);
      setEventUpdatesDialogOpen(false);
      if (activeEdition?.id) await loadEventUpdates(selectedEventId, activeEdition.id);
    } catch (caught) {
      console.error("Unable to create organizer event update", caught);
      setEventUpdateError("Impossible d'envoyer la notification.");
    } finally {
      setEventUpdateSending(false);
    }
  };

  const deleteEventUpdate = async (update: OrganizerRaceEventUpdate) => {
    if (!selectedEventId || !accessToken || eventUpdateDeletingId) return;

    setEventUpdateDeletingId(update.id);
    setEventUpdateError(null);
    try {
      const response = await fetch(
        `/api/organizer/events/${selectedEventId}/updates?updateId=${encodeURIComponent(update.id)}&editionId=${encodeURIComponent(activeEdition?.id ?? "")}`,
        {
          method: "DELETE",
          headers: authHeaders,
        }
      );
      const data = (await response.json().catch(() => null)) as { deletedUpdateId?: string; message?: string } | null;
      if (!response.ok) {
        setEventUpdateError(data?.message ?? "Impossible de supprimer le message.");
        return;
      }

      setEventUpdates((current) => current.filter((item) => item.id !== update.id));
      showToast("success", "Message supprimé.");
    } catch (caught) {
      console.error("Unable to delete organizer event update", caught);
      setEventUpdateError("Impossible de supprimer le message.");
    } finally {
      setEventUpdateDeletingId(null);
    }
  };

  const openWebsiteImportDialog = () => {
    websiteImportAbortRef.current?.abort();
    websiteImportAbortRef.current = null;
    setWebsiteImportError(null);
    setWebsiteImportWorkflow(null);
    setWebsiteImportFormatDecisions([]);
    setWebsiteImportFieldSelections({});
    setWebsiteImportUrl(eventForm.organizerDetails.officialWebsiteUrl ?? "");
    setWebsiteImportFormatUrls([""]);
    setWebsiteImportDocuments([]);
    setWebsiteImportUploadProgress(null);
    setWebsiteImportOpen(true);
  };

  const publishRaceRacebook = async (raceId: string, makePublic = false) => {
    if (!accessToken || status !== "idle") return false;
    if (!(await saveBeforeNavigation())) return false;
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/races/${raceId}/publications`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ makePublic }),
      });
      const data = (await response.json().catch(() => null)) as {
        state?: RacebookPublicationState;
        message?: string;
        checks?: RacebookPublicationIssue[];
      } | null;
      if (!response.ok || !data?.state) {
        if (response.status === 409 && data?.checks) {
          setPublicationDialog((current) => current?.raceId === raceId ? { ...current, checks: data.checks! } : current);
        }
        if (response.status === 403 && shouldOpenPublicationOffer(activeTier)) openPricingDialog("publication");
        else showToast("error", data?.message ?? "Impossible de publier ce Livret coureur.");
        return false;
      }
      setPublicationStatesByRace((current) => ({ ...current, [raceId]: data.state! }));
      if (makePublic) {
        setEventDetail((current) => current?.id === selectedEventId ? {
          ...current,
          races: current.races.map((race) => race.id === raceId ? {
            ...race,
            is_live: true,
            racebook_preview_is_visible: true,
            racebook_is_live: true,
          } : race),
        } : current);
      }
      await loadPublicationState(raceId, true);
      setPublicationDialog((current) => current?.raceId === raceId ? null : current);
      showToast("success", `Livret coureur publié · version ${data.state.currentVersion ?? "—"}.`);
      return true;
    } catch (caught) {
      console.error("Unable to publish organizer RaceBook", caught);
      showToast("error", "Impossible de publier ce Livret coureur.");
      return false;
    } finally {
      setStatus("idle");
    }
  };

  const openRacePublicationDialog = async (raceId: string, label: string) => {
    if (!accessToken || status !== "idle" || autosaveState !== "saved") return;
    setPublicationDialog({ raceId, label, changedFields: [], checks: [], affiliateSlots: [], partnersOptionAvailable: false, loading: true });
    try {
      const response = await fetch(`/api/organizer/races/${raceId}/publications?limit=1&includeChanges=true`, {
        headers: authHeaders,
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        state?: RacebookPublicationState;
        changedFields?: string[];
        checks?: RacebookPublicationIssue[];
        partnerSlots?: { affiliateSlots?: PublicationAffiliateSlot[]; partnersOptionAvailable?: boolean };
        message?: string;
      } | null;
      if (!response.ok || !data?.state) {
        showToast("error", data?.message ?? "Impossible de préparer la publication.");
        setPublicationDialog(null);
        return;
      }
      setPublicationStatesByRace((current) => ({ ...current, [raceId]: data.state! }));
      setPublicationDialog({
        raceId,
        label,
        changedFields: data.changedFields?.length ? data.changedFields : ["Mise à jour du Livret coureur"],
        checks: data.checks ?? [],
        affiliateSlots: data.partnerSlots?.affiliateSlots ?? [],
        partnersOptionAvailable: data.partnerSlots?.partnersOptionAvailable === true,
        loading: false,
      });
    } catch (caught) {
      console.error("Unable to prepare organizer RaceBook publication", caught);
      showToast("error", "Impossible de préparer la publication.");
      setPublicationDialog(null);
    }
  };

  const openPublicationHistoryDialog = async (
    raceId: string,
    label: string,
    intent: "history" | "restore",
  ) => {
    if (!accessToken) return;
    setPublicationHistoryDialog({ raceId, label, intent });
    setPublicationHistoryRaceId(null);
    setPublicationHistory([]);
    const state = await loadPublicationState(raceId, true);
    if (!state) {
      setPublicationHistoryDialog(null);
      showToast("error", "Impossible de charger l’historique des versions.");
    }
  };

  const restoreRacePublication = async () => {
    if (!restorePublication || status !== "idle") return;
    const { raceId, publication } = restorePublication;
    setStatus("saving");
    try {
      const response = await fetch(`/api/organizer/races/${raceId}/publications/${publication.id}/restore`, {
        method: "POST",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as { state?: RacebookPublicationState; message?: string } | null;
      if (!response.ok || !data?.state) {
        showToast("error", data?.message ?? "Impossible de restaurer cette publication.");
        return;
      }
      setPublicationStatesByRace((current) => ({ ...current, [raceId]: data.state! }));
      setRestorePublication(null);
      await loadPublicationState(raceId, true);
      showToast("success", `Publication restaurée · nouvelle version ${data.state.currentVersion ?? "—"}.`);
    } catch (caught) {
      console.error("Unable to restore organizer RaceBook publication", caught);
      showToast("error", "Impossible de restaurer cette publication.");
    } finally {
      setStatus("idle");
    }
  };

  const publishEditionRacebooks = async () => {
    if (!accessToken || !activeEdition?.id || !selectedEventId || status !== "idle") return;
    if (!(await saveBeforeNavigation())) return;

    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(`/api/organizer/editions/${activeEdition.id}/publications`, {
        method: "POST",
        headers: authHeaders,
      });
      const data = (await response.json().catch(() => null)) as {
        publishedRaceIds?: string[];
        states?: Array<RacebookPublicationState & { raceId: string }>;
        message?: string;
      } | null;
      if (!response.ok || !data?.publishedRaceIds?.length) {
        showToast("error", data?.message ?? "Impossible de publier les Livrets coureurs de cette édition.");
        return;
      }

      const publishedIds = new Set(data.publishedRaceIds);
      if (data.states) setPublicationStatesByRace((current) => ({
        ...current,
        ...Object.fromEntries(data.states!.map(({ raceId, ...state }) => [raceId, state])),
      }));
      showToast(
        "success",
        `${publishedIds.size} Livret${publishedIds.size > 1 ? "s coureurs publiés" : " coureur publié"} pour les coureurs.`
      );
      if (activeRace?.id && publishedIds.has(activeRace.id)) await loadPublicationState(activeRace.id, true);
    } catch (caught) {
      console.error("Unable to publish organizer edition RaceBooks", caught);
      showToast("error", "Impossible de publier les Livrets coureurs de cette édition.");
    } finally {
      setStatus("idle");
    }
  };

  const discoverWebsiteImport = async () => {
    if (!selectedEventId || !accessToken) return;
    if (!activeEdition?.id) {
      setWebsiteImportError("Sélectionne une édition avant de lancer l’import.");
      return;
    }
    const url = websiteImportUrl.trim();
    const additionalUrls = websiteImportFormatUrls.map((additionalUrl) => additionalUrl.trim()).filter(Boolean);
    if (!url && additionalUrls.length === 0 && websiteImportDocuments.length === 0) {
      setWebsiteImportError("Ajoute un site, une URL officielle supplémentaire ou un document avant de lancer l'analyse.");
      return;
    }
    if ([url, ...additionalUrls].some((candidate) => candidate && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(candidate))) {
      setWebsiteImportError("Chaque adresse doit être complète et commencer par https:// (par exemple https://montrail.fr).");
      return;
    }
    if (!describeWebsiteImportQuota(websiteImportQuota).canLaunch) return;

    const analyticsContext = { eventId: selectedEventId, editionYear: selectedEditionYear };
    setWebsiteImportBusyAction("discover");
    setWebsiteImportError(null);
    setWebsiteImportUrl(url);
    setWebsiteImportUploadProgress(null);
    websiteImportAbortRef.current?.abort();
    const controller = new AbortController();
    websiteImportAbortRef.current = controller;
    let uploadedDocuments: OrganizerImportDocumentReference[] = [];
    let discoverySucceeded = false;
    trackWebsiteImportStarted(analyticsContext, {
      urlCount: (url ? 1 : 0) + additionalUrls.length,
      documentCount: websiteImportDocuments.length,
    });
    try {
      if (websiteImportDocuments.length > 0) {
        if (!session?.id) throw new Error("Session organisateur introuvable.");
        uploadedDocuments = await uploadTemporaryOrganizerImportDocuments({
          documents: websiteImportDocuments,
          userId: session.id,
          accessToken,
          signal: controller.signal,
          onProgress: setWebsiteImportUploadProgress,
        });
        // The upload is done: from here the dialog shows the reading status instead of the upload bar.
        setWebsiteImportUploadProgress(null);
      }
      setWebsiteImportReadingStarted(true);
      const response = await fetch(`/api/organizer/events/${selectedEventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          action: "discover-formats",
          url,
          additionalUrls,
          documents: uploadedDocuments,
          editionId: activeEdition.id,
        }),
      });
      const data = (await response.json().catch(() => null)) as WebsiteImportDiscoveryResponse | null;
      if (data?.quota) setWebsiteImportQuota(data.quota);
      if (!response.ok || data?.workflow?.step !== "formats") {
        setWebsiteImportWorkflow(null);
        setWebsiteImportFormatDecisions([]);
        setWebsiteImportFieldSelections({});
        setWebsiteImportError(
          data?.message ??
            (response.status === 413
              ? "Le serveur a refusé l'analyse du document. Vérifie qu'il ne dépasse pas 25 Mo puis réessaie."
              : `L'analyse a échoué côté serveur (HTTP ${response.status}). Réessaie dans quelques instants.`)
        );
        // A 429 carrying the allowance means it is used up; a 429 without it is the per-minute rate limit.
        if (response.status === 429 && data?.quota) {
          if (!websiteImportExhaustedTrackedRef.current) {
            websiteImportExhaustedTrackedRef.current = true;
            trackWebsiteImportAllowanceExhausted(analyticsContext, { trigger: "launch_refused", limit: data.quota.limit });
          }
        } else {
          trackWebsiteImportFailed(analyticsContext, { step: "discover", httpStatus: response.status });
          // A failed analysis gives its slot back: read the allowance again.
          if (!data?.quota) setWebsiteImportQuotaRefresh((value) => value + 1);
        }
        return;
      }

      discoverySucceeded = true;
      trackWebsiteImportFormatsFound(analyticsContext, {
        formatCount: data.workflow.candidates.length,
        assisted: data.workflow.assisted,
      });
      setWebsiteImportWorkflow(data.workflow);
      setWebsiteImportFormatDecisions(
        buildInitialWebsiteImportFormatDecisions(data.workflow.candidates, websiteImportExistingRaces)
      );
      setWebsiteImportFieldSelections({});
    } catch (caught) {
      if (controller.signal.aborted) {
        setWebsiteImportError("Analyse annulée.");
        return;
      }
      console.error("Unable to discover organizer import formats", caught);
      trackWebsiteImportFailed(analyticsContext, { step: "discover", httpStatus: 0 });
      setWebsiteImportWorkflow(null);
      setWebsiteImportFormatDecisions([]);
      setWebsiteImportFieldSelections({});
      setWebsiteImportError("La connexion au serveur a été interrompue pendant l'analyse. Réessaie dans quelques instants.");
      setWebsiteImportQuotaRefresh((value) => value + 1);
    } finally {
      if (!discoverySucceeded) await removeTemporaryOrganizerImportDocuments(uploadedDocuments, accessToken);
      if (websiteImportAbortRef.current === controller) {
        websiteImportAbortRef.current = null;
        setWebsiteImportBusyAction(null);
        setWebsiteImportUploadProgress(null);
        setWebsiteImportReadingStarted(false);
      }
    }
  };

  // `?importUrl=` prefills the source and opens the dialog; the organizer launches the analysis
  // (it spends one of the daily analyses, so it never starts without a click).
  useEffect(() => {
    if (!requestedImportUrl || !requestedEventId || eventDetail?.id !== requestedEventId || !accessToken) return;
    const bootstrapKey = `${requestedEventId}:${requestedImportUrl}`;
    if (handledWebsiteImport.current === bootstrapKey) return;
    handledWebsiteImport.current = bootstrapKey;
    websiteImportAbortRef.current?.abort();
    websiteImportAbortRef.current = null;
    setWebsiteImportError(null);
    setWebsiteImportWorkflow(null);
    setWebsiteImportFormatDecisions([]);
    setWebsiteImportFieldSelections({});
    setWebsiteImportUrl(requestedImportUrl);
    setWebsiteImportFormatUrls([""]);
    setWebsiteImportDocuments([]);
    setWebsiteImportUploadProgress(null);
    setWebsiteImportOpen(true);
    window.history.replaceState({}, "", "/organizer");
  }, [accessToken, eventDetail?.id, requestedEventId, requestedImportUrl]);

  const analyzeWebsiteImportFields = async (sessionId: string) => {
    if (!selectedEventId || !accessToken) return;
    setWebsiteImportBusyAction("analyze");
    setWebsiteImportError(null);
    try {
      const response = await fetch(`/api/organizer/events/${selectedEventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "analyze-fields", sessionId }),
      });
      const data = (await response.json().catch(() => null)) as
        | { workflow?: WebsiteImportReviewWorkflow; message?: string }
        | null;
      if (!response.ok || data?.workflow?.step !== "review") {
        trackWebsiteImportFailed({ eventId: selectedEventId, editionYear: selectedEditionYear }, { step: "analyze", httpStatus: response.status });
        setWebsiteImportError(data?.message ?? "Les formats ont été confirmés, mais l’analyse des champs a échoué. Relance l’analyse.");
        return;
      }
      setWebsiteImportWorkflow(data.workflow);
      setWebsiteImportFieldSelections(buildInitialWebsiteImportFieldSelections(data.workflow));
    } catch (caught) {
      console.error("Unable to analyze organizer import fields", caught);
      trackWebsiteImportFailed({ eventId: selectedEventId, editionYear: selectedEditionYear }, { step: "analyze", httpStatus: 0 });
      setWebsiteImportError("Les formats ont été confirmés, mais l’analyse des champs a été interrompue.");
    } finally {
      setWebsiteImportBusyAction(null);
    }
  };

  const confirmWebsiteImportFormats = async () => {
    if (!selectedEventId || !accessToken || websiteImportWorkflow?.step !== "formats") return;
    const invalidDecision = websiteImportFormatDecisions.find(
      (decision) =>
        decision.mode !== "ignore" &&
        (!decision.name.trim() || (decision.mode === "bind-existing" && !decision.targetRaceId))
    );
    if (invalidDecision) {
      setWebsiteImportError("Chaque format conservé doit avoir un nom et, pour un rattachement, une cible existante.");
      return;
    }
    if (!websiteImportFormatDecisions.some((decision) => decision.mode !== "ignore")) {
      setWebsiteImportError("Confirme au moins un format, ou ajoute manuellement le format manquant.");
      return;
    }

    setWebsiteImportBusyAction("confirm");
    setWebsiteImportError(null);
    try {
      const response = await fetch(`/api/organizer/events/${selectedEventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm-formats",
          sessionId: websiteImportWorkflow.sessionId,
          discoverySnapshot: websiteImportWorkflow.discoverySnapshot,
          discoverySignature: websiteImportWorkflow.discoverySignature,
          confirmedFormats: websiteImportFormatDecisions.map((decision) => ({
            candidateKeys: decision.candidateKeys,
            mode: decision.mode,
            targetRaceId: decision.targetRaceId,
            name: decision.name.trim() || "Format ignoré",
          })),
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { workflow?: WebsiteImportWorkflow; message?: string }
        | null;
      if (!response.ok || data?.workflow?.step !== "fields") {
        trackWebsiteImportFailed({ eventId: selectedEventId, editionYear: selectedEditionYear }, { step: "confirm", httpStatus: response.status });
        setWebsiteImportError(data?.message ?? "Impossible de confirmer les formats détectés.");
        return;
      }
      setWebsiteImportWorkflow(data.workflow);
      for (const race of eventDetail?.races ?? []) invalidateOrganizerRaceDataCache(race.id);
      await loadEvent(selectedEventId, activeTab, selectedEditionYear);
      await analyzeWebsiteImportFields(data.workflow.sessionId);
    } catch (caught) {
      console.error("Unable to confirm organizer import formats", caught);
      trackWebsiteImportFailed({ eventId: selectedEventId, editionYear: selectedEditionYear }, { step: "confirm", httpStatus: 0 });
      setWebsiteImportError("La confirmation des formats a été interrompue.");
    } finally {
      setWebsiteImportBusyAction((current) => current === "confirm" ? null : current);
    }
  };

  const updateWebsiteImportFormatDecision = (
    groupId: string,
    change: Partial<WebsiteImportFormatDecision>
  ) => {
    setWebsiteImportFormatDecisions((current) =>
      current.map((decision) => decision.groupId === groupId ? { ...decision, ...change } : decision)
    );
    setWebsiteImportError(null);
  };

  const addManualWebsiteImportFormat = () => {
    setWebsiteImportFormatDecisions((current) => [
      ...current,
      {
        groupId: `manual-${crypto.randomUUID()}`,
        candidateKeys: [],
        mode: "create",
        targetRaceId: null,
        name: `Format ${current.filter((decision) => decision.mode !== "ignore").length + 1}`,
        manual: true,
      },
    ]);
  };

  const removeWebsiteImportFormatDecision = (groupId: string) => {
    setWebsiteImportFormatDecisions((current) => current.filter((decision) => decision.groupId !== groupId));
  };

  const mergeWebsiteImportFormatDecision = (groupId: string, targetGroupId: string) => {
    setWebsiteImportFormatDecisions((current) => {
      const source = current.find((decision) => decision.groupId === groupId);
      if (!source || groupId === targetGroupId) return current;
      return current
        .filter((decision) => decision.groupId !== groupId)
        .map((decision) =>
          decision.groupId === targetGroupId
            ? { ...decision, candidateKeys: Array.from(new Set([...decision.candidateKeys, ...source.candidateKeys])) }
            : decision
        );
    });
  };

  const separateWebsiteImportCandidate = (groupId: string, candidateKey: string) => {
    if (websiteImportWorkflow?.step !== "formats") return;
    const candidate = websiteImportWorkflow.candidates.find(
      (item) => item.candidateKey === candidateKey
    );
    setWebsiteImportFormatDecisions((current) => {
      const source = current.find((decision) => decision.groupId === groupId);
      if (!source || source.candidateKeys.length < 2) return current;
      return [
        ...current.map((decision) =>
          decision.groupId === groupId
            ? { ...decision, candidateKeys: decision.candidateKeys.filter((key) => key !== candidateKey) }
            : decision
        ),
        {
          groupId: `candidate-${candidateKey}-${crypto.randomUUID()}`,
          candidateKeys: [candidateKey],
          mode: "create" as const,
          targetRaceId: null,
          name: candidate?.names[0] ?? "Format séparé",
        },
      ];
    });
  };

  const closeWebsiteImportDialog = async () => {
    if (websiteImportBusyAction === "discover") {
      websiteImportAbortRef.current?.abort();
      setWebsiteImportOpen(false);
      return;
    }
    if (websiteImportBusyAction !== null) return;
    const sessionId = websiteImportWorkflow?.sessionId;
    setWebsiteImportOpen(false);
    if (!sessionId || !selectedEventId || !accessToken) return;
    try {
      await fetch(`/api/organizer/events/${selectedEventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", sessionId }),
      });
    } catch (caught) {
      console.error("Unable to cancel organizer import session", caught);
    }
  };

  const visibleModuleChoices = ORGANIZER_MODULES.map((module) => {
    const racePersistedValues = moduleSettings && module.scope === "race"
      ? websiteImportExistingRaces.map(
          (race) => moduleSettings.races[race.id]?.[module.key as OrganizerRaceModuleKey] ?? module.defaultEnabled,
        )
      : [];
    const persistedEnabled = moduleSettings
      ? module.scope === "edition"
        ? moduleSettings.edition[module.key as OrganizerEditionModuleKey]
        : activeRace
          ? moduleSettings.races[activeRace.id]?.[module.key as OrganizerRaceModuleKey] ?? module.defaultEnabled
          : racePersistedValues.length > 0 && racePersistedValues.every(Boolean)
      : module.defaultEnabled;
    const stagedEnabled = moduleSettingsDraft[module.key];
    const enabled = stagedEnabled ?? persistedEnabled;
    const mixed = stagedEnabled === undefined
      && module.scope === "race"
      && !activeRace
      && racePersistedValues.some(Boolean)
      && racePersistedValues.some((value) => !value);
    return { ...module, enabled, persistedEnabled, mixed, state: getOrganizerModuleState(activeTier, module.key, enabled, moduleSettings?.featureGrants ?? []) };
  });
  const moduleIdByKey: Partial<Record<OrganizerModuleKey, OrganizerModuleId>> = {
    equipment: "equipment",
    bib_pickup: "bibPickup",
    access: "access",
    services: "services",
    branding: "branding",
    sponsors: "sponsors",
    aid_stations: "aidStations",
    supporter_points: "aidStations",
    awards: "awards",
    official_products: "products",
  };
  const usedModuleKeys = visibleModuleChoices.flatMap((module) => {
    if (!module.enabled) return [];
    if (module.key === "start_waves") return currentStartWaveCount > 0 ? [module.key] : [];
    if (module.key === "relay") return relayPoints.length > 0 ? [module.key] : [];
    if (module.key === "supporter_points") return supporterPoints.length > 0 ? [module.key] : [];
    if (module.key === "official_products") return stationProducts.length > 0 ? [module.key] : [];
    const moduleId = moduleIdByKey[module.key];
    const summaries = module.scope === "edition" ? completion?.eventModules : completion?.formatModules;
    return moduleId && summaries?.some((summary) => summary.id === moduleId && summary.status !== "empty")
      ? [module.key]
      : [];
  });
  const usedAdvancedGroups: OrganizerAdvancedGroupKey[] = activeRace ? [
    ...(raceForm.organizerDetails.mandatoryEquipment.overrideEnabled ? ["format_equipment" as const] : []),
    ...(raceForm.organizerDetails.bibPickup.overrideEnabled ? ["format_bib_pickup" as const] : []),
    ...(raceForm.organizerDetails.access.overrideEnabled ? ["format_access" as const] : []),
  ] : [];
  const grantedFeatures = moduleSettings?.featureGrants ?? [];
  const ungrantedUsedModules = usedModuleKeys.filter((key) => !grantedFeatures.includes(`module.${key}` as OrganizerFeatureKey));
  const ungrantedAdvancedGroups = usedAdvancedGroups.filter((key) => !grantedFeatures.includes(`advanced.${key}` as OrganizerFeatureKey));
  const requiredPublicationTier = getMinimumOrganizerPublicationTier(ungrantedUsedModules, ungrantedAdvancedGroups);
  const privateDraftModules = visibleModuleChoices.filter(
    (module) => usedModuleKeys.includes(module.key)
      && ORGANIZER_TIER_RANK[module.minimumTier] > ORGANIZER_TIER_RANK[activeTier],
  );
  const privateDraftAdvancedCount = ORGANIZER_TIER_RANK[activeTier] < ORGANIZER_TIER_RANK.complete
    ? usedAdvancedGroups.length
    : 0;
  const privateDraftCount = privateDraftModules.length + privateDraftAdvancedCount;
  const activeModuleKey: OrganizerModuleKey | null =
    activeModule === "bibPickup" ? "bib_pickup"
      : activeModule === "aidStations" ? "aid_stations"
        : activeModule === "products" ? "official_products"
          : ORGANIZER_MODULES.some((module) => module.key === activeModule)
            ? activeModule as OrganizerModuleKey
            : null;
  const activeModuleChoice = activeModule === "aidStations"
    ? visibleModuleChoices
        .filter((module) => ["aid_stations", "supporter_points", "start_waves", "relay"].includes(module.key) && module.state === "draftOnly")
        .sort((left, right) => ORGANIZER_TIER_RANK[right.minimumTier] - ORGANIZER_TIER_RANK[left.minimumTier])[0]
      ?? visibleModuleChoices.find((module) => module.key === "aid_stations")
      ?? null
    : activeModuleKey
      ? visibleModuleChoices.find((module) => module.key === activeModuleKey) ?? null
      : null;
  const moduleSettingsChangesCount = Object.keys(moduleSettingsDraft).length;

  const applyWebsiteImport = async () => {
    if (!selectedEventId || !accessToken || websiteImportWorkflow?.step !== "review") return;
    if (!(await saveBeforeNavigation())) return;

    setWebsiteImportBusyAction("apply");
    setWebsiteImportError(null);
    try {
      const response = await fetch(`/api/organizer/events/${selectedEventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply-fields",
          sessionId: websiteImportWorkflow.sessionId,
          fieldSnapshot: websiteImportWorkflow.fieldSnapshot,
          fieldSignature: websiteImportWorkflow.fieldSignature,
          selections: Object.values(websiteImportFieldSelections),
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            applied?: {
              eventUpdated: boolean;
              formatsUpdated: number;
              draftsRemaining: number;
              formatsCompleted: number;
            };
            message?: string;
          }
        | null;

      if (!response.ok || !data?.applied) {
        trackWebsiteImportFailed({ eventId: selectedEventId, editionYear: selectedEditionYear }, { step: "apply", httpStatus: response.status });
        setWebsiteImportError(data?.message ?? "Impossible d’intégrer les informations sélectionnées.");
        return;
      }

      trackWebsiteImportApplied(
        { eventId: selectedEventId, editionYear: selectedEditionYear },
        { eventUpdated: data.applied.eventUpdated, formatsUpdated: data.applied.formatsUpdated }
      );
      showToast(
        "success",
        `Import appliqué : ${data.applied.formatsUpdated} format(s) enrichi(s), ${data.applied.formatsCompleted} complet(s), ${data.applied.draftsRemaining} brouillon(s) restant(s).`
      );
      setWebsiteImportOpen(false);
      for (const race of eventDetail?.races ?? []) invalidateOrganizerRaceDataCache(race.id);
      await loadEvent(selectedEventId, activeTab, selectedEditionYear);
    } catch (caught) {
      console.error("Unable to apply organizer website import", caught);
      trackWebsiteImportFailed({ eventId: selectedEventId, editionYear: selectedEditionYear }, { step: "apply", httpStatus: 0 });
      setWebsiteImportError("Impossible d’intégrer les informations sélectionnées.");
    } finally {
      setWebsiteImportBusyAction(null);
    }
  };

  if (isLoading) return <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">Vérification de session...</div>;
  if (!session) return <OrganizerSignedOutCard />;

  const pendingClaims = claims.filter((claim) => claim.status === "pending");
  const rejectedClaims = claims.filter((claim) => claim.status === "rejected");
  if (memberships.length === 0) return <OrganizerNoMembershipCard pendingClaims={pendingClaims} rejectedClaims={rejectedClaims} />;

  const tabs = [
    { id: EVENT_TAB_ID, label: "Événement" },
    ...workspaceRaceSeriesGroups.map((group) => ({
      id: group.id,
      label: `${group.seriesName}${group.races.some((race) => race.data_status === "draft") ? " · brouillon" : ""}`,
      visibility: ((): RacebookVisibilityState => {
        const race = group.races.find((candidate) =>
          candidate.edition_id === activeEdition?.id || getRaceEditionYearValue(candidate.race_date) === selectedEditionYear
        );
        if (race?.racebook_is_live === true) return "public";
        if (race?.racebook_preview_is_visible === false) return "hidden";
        return "private";
      })(),
    })),
    { id: ADD_FORMAT_TAB_ID, label: "+" },
  ];
  const isEventTab = activeTab === EVENT_TAB_ID;
  const modifiedFormatCount = websiteImportExistingRaces.filter((race) => publicationStatesByRace[race.id]?.hasUnpublishedChanges).length;

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-8 sm:px-6">
      <OrganizerToast toast={toast} />
      <OrganizerInvoicesDialog
        open={invoicesDialogOpen}
        onOpenChange={setInvoicesDialogOpen}
        eventId={selectedEventId}
        accessToken={accessToken}
      />
      <OrganizerSummaryHeader
        selectedMembership={selectedMembership}
        event={eventDraft}
        memberships={memberships}
        selectedEventId={selectedEventId}
        editionRequests={editionRequests}
        selectedEditionYear={selectedEditionYear}
        newEditionDate={newEditionDate}
        newEditionEndDate={newEditionEndDate}
        publicationRequestStates={currentPublicationRequests}
        onSelectedEventChange={(eventId) => {
          saveCurrentScopeInBackground();
          setSelectedEventId(eventId);
          setDashboardView("content");
          setActiveTab(EVENT_TAB_ID);
          setActiveModule("event");
        }}
        onSelectedEditionYearChange={(year) => {
          if (year === selectedEditionYear) return;
          saveCurrentScopeInBackground();
          setSelectedEditionYear(year);
        }}
        onEditionDateChange={setNewEditionDate}
        onEditionEndDateChange={setNewEditionEndDate}
        onRequestEdition={requestNewEdition}
        onImportWebsite={openWebsiteImportDialog}
        completion={completion}
        isVisibilityOnboardingActive={organizerOnboardingOpen && organizerOnboardingStep === 5}
        autosaveState={autosaveState}
        lastAutosavedAt={lastAutosavedAt}
        status={status}
        activeRaceId={activeRace?.id ?? null}
        modifiedFormatCount={modifiedFormatCount}
        publicationStatesByRace={publicationStatesByRace}
        onRetryAutosave={() => {
          setAutosaveState("idle");
          saveCurrentScopeInBackground();
        }}
        onNotifyFollowers={(raceId) => {
          if (ORGANIZER_TIER_RANK[activeTier] < ORGANIZER_TIER_RANK.complete) {
            openPricingDialog("notification");
            return;
          }
          setEventUpdateError(null);
          setEventUpdateRaceId(raceId ?? null);
          setEventUpdatesDialogOpen(true);
        }}
        onRequestPublication={() => {
          requestPublication();
        }}
        onRacebookVisibilityChange={(raceId, visibility) => {
          void setRacebookVisibility(raceId, visibility);
        }}
        onPublishRace={(raceId, label) => {
          void openRacePublicationDialog(raceId, label);
        }}
        onOpenPublicationHistory={(raceId, label, intent) => {
          void openPublicationHistoryDialog(raceId, label, intent);
        }}
        onEditionVisibilityChange={setEditionVisibility}
        onDeleteEdition={deleteSelectedEdition}
        onDeleteEvent={deleteSelectedEvent}
        onReplayOnboarding={replayOrganizerOnboarding}
        onOpenInvoices={() => setInvoicesDialogOpen(true)}
        onOpenAnalytics={() => {
          saveCurrentScopeInBackground();
          setDashboardView("analytics");
        }}
        onManageSections={() => {
          setDashboardView("content");
          openModuleSettingsDialog();
        }}
        manageSectionsDisabled={!moduleSettings}
      />

      <Dialog open={publicationDialog !== null} onOpenChange={(open) => { if (!open && status === "idle") setPublicationDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publier les modifications · {publicationDialog?.label}</DialogTitle>
            <DialogDescription>
              Les informations suivantes remplaceront ensemble la version actuellement visible dans le Livret coureur.
            </DialogDescription>
          </DialogHeader>
          {publicationDialog?.loading ? (
            <p className="text-sm text-muted-foreground">Analyse des modifications…</p>
          ) : (
            <ul className="grid gap-2 rounded-lg border border-border bg-muted/20 p-3 text-sm text-foreground">
              {publicationDialog?.changedFields.map((field) => (
                <li key={field} className="flex items-start gap-2">
                  <span aria-hidden="true" className="mt-0.5 text-brand">•</span>
                  <span>{field}</span>
                </li>
              ))}
            </ul>
          )}
          {publicationDialog && !publicationDialog.loading ? (
            <PublicationReview
              checks={publicationDialog.checks}
              affiliateSlots={publicationDialog.affiliateSlots}
              partnersOptionAvailable={publicationDialog.partnersOptionAvailable}
            />
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPublicationDialog(null)} disabled={status !== "idle"}>Annuler</Button>
            <Button
              type="button"
              disabled={!publicationDialog || publicationDialog.loading || status !== "idle" || hasBlockingRacebookPublicationIssue(publicationDialog.checks)}
              onClick={() => publicationDialog && void publishRaceRacebook(publicationDialog.raceId)}
            >
              {status === "saving" ? "Publication…" : "Publier"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={publicationHistoryDialog !== null} onOpenChange={(open) => { if (!open && status === "idle") setPublicationHistoryDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {publicationHistoryDialog?.intent === "restore" ? "Restaurer une ancienne version" : "Historique des versions"}
              {publicationHistoryDialog ? ` · ${publicationHistoryDialog.label}` : ""}
            </DialogTitle>
            <DialogDescription>Les dix publications les plus récentes sont conservées.</DialogDescription>
          </DialogHeader>
          {publicationHistoryDialog && publicationHistoryRaceId !== publicationHistoryDialog.raceId ? (
            <p className="text-sm text-muted-foreground">Chargement de l’historique…</p>
          ) : publicationHistory.length > 0 ? (
            <div className="grid max-h-[50vh] gap-2 overflow-y-auto pr-1">
              {publicationHistory.map((publication) => {
                const isCurrent = publication.id === publicationStatesByRace[publicationHistoryDialog?.raceId ?? ""]?.currentPublicationId;
                return (
                  <div key={publication.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2 text-sm">
                    <span>
                      Version {publication.version} · {formatUpdateDate(publication.publishedAt)}
                      {publication.restoredFromPublicationId ? " · restauration" : ""}
                      {isCurrent ? " · en ligne" : ""}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      className="!h-9"
                      disabled={status !== "idle" || isCurrent || !publicationHistoryDialog}
                      onClick={() => publicationHistoryDialog && setRestorePublication({
                        raceId: publicationHistoryDialog.raceId,
                        label: publicationHistoryDialog.label,
                        publication,
                      })}
                    >
                      Restaurer
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Aucune publication antérieure.</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPublicationHistoryDialog(null)} disabled={status !== "idle"}>Fermer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={restorePublication !== null} onOpenChange={(open) => { if (!open) setRestorePublication(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restaurer cette publication · {restorePublication?.label} ?</DialogTitle>
            <DialogDescription>
              Une nouvelle version identique sera publiée. Le brouillon actuel sera conservé et restera signalé comme non publié s’il diffère.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRestorePublication(null)} disabled={status !== "idle"}>Annuler</Button>
            <Button type="button" onClick={() => void restoreRacePublication()} disabled={status !== "idle"}>Restaurer cette publication</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={destructiveConfirmation === "gpx"}
        onOpenChange={(open) => { if (!open) setDestructiveConfirmation(null); }}
        title="Supprimer ce GPX source ?"
        description="Les ravitaillements et les métriques du format seront conservés."
        confirmLabel="Supprimer le GPX"
        onConfirm={() => void deleteGpx()}
      />
      <ConfirmDialog
        open={destructiveConfirmation === "race"}
        onOpenChange={(open) => { if (!open) setDestructiveConfirmation(null); }}
        title={`Supprimer le format ${activeRace?.name ?? ""} ?`}
        description="Cette action est définitive."
        confirmLabel="Supprimer le format"
        onConfirm={() => void deleteActiveRace()}
      />
      <Dialog
        open={eventUpdateDeleteConfirmation !== null}
        onOpenChange={(open) => {
          if (!open && eventUpdateDeletingId === null) setEventUpdateDeleteConfirmation(null);
        }}
      >
        <DialogContent role="alertdialog" aria-modal="true">
          <DialogHeader>
            <DialogTitle>Supprimer ce message ?</DialogTitle>
            <DialogDescription>Il ne sera plus visible dans l’historique des coureurs.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEventUpdateDeleteConfirmation(null)} disabled={eventUpdateDeletingId !== null}>Annuler</Button>
            <Button
              type="button"
              className="bg-red-700 hover:bg-red-800"
              disabled={eventUpdateDeletingId !== null}
              onClick={() => {
                const update = eventUpdateDeleteConfirmation;
                setEventUpdateDeleteConfirmation(null);
                if (update) void deleteEventUpdate(update);
              }}
            >
              Supprimer le message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          {error.includes("nom de l’événement") ? <a className="font-semibold underline" href="#organizer-event-name">Corriger le nom</a> : null}
          {error.includes("date de fin") ? <a className="font-semibold underline" href="#organizer-edition-end-date">Corriger la date de fin</a> : null}
          {error.includes("liens sociaux") ? <a className="font-semibold underline" href="#organizer-instagram-url">Corriger les liens sociaux</a> : null}
        </div>
      ) : null}

      <CommandPalette
        open={fieldSearchOpen && fieldSearchAvailable}
        onOpenChange={changeFieldSearchOpen}
        items={fieldSearch.items}
        query={fieldSearchQuery}
        onQueryChange={setFieldSearchQuery}
        onSelect={navigateToField}
        placeholder="Rechercher un paramètre : barrière horaire, parking, dossard…"
        emptyText="Aucun paramètre ne correspond. Essaie un autre mot (ex. ravito, matériel, accès)."
        limitPerGroup={6}
      />

      {dashboardView === "content" ? <>
      <div className="grid items-start gap-4 min-[1320px]:grid-cols-[240px_minmax(0,1fr)_300px]">
      {completion ? (
        <div className="space-y-2 min-[1320px]:sticky min-[1320px]:top-3 min-[1320px]:col-start-1 min-[1320px]:row-start-1 min-[1320px]:max-h-[calc(100dvh-1.5rem)] min-[1320px]:overflow-y-auto min-[1320px]:overscroll-contain">
          <CompletionTabsPanel
            tabs={tabs}
            activeTab={activeTab}
            activeRace={activeRace}
            completion={completion}
            dirtyModules={dirtyModules}
            onTabChange={handleTabChange}
            onSelectModule={(moduleId) => {
              if (moduleId !== activeModule) {
                saveCurrentScopeInBackground();
                setActiveModule(moduleId);
              }
              window.setTimeout(() => {
                const editor = document.getElementById("organizer-onboarding-editor");
                editor?.scrollIntoView({ behavior: "smooth", block: "start" });
                editor?.focus({ preventScroll: true });
              }, 0);
            }}
            activeModule={activeModule}
            onOpenFieldSearch={openFieldSearch}
          />
          <Button type="button" variant="ghost" className="w-full" onClick={openModuleSettingsDialog} disabled={!moduleSettings} title="Choisir les sections affichées dans le Livret coureur sans supprimer leur contenu.">
            Gérer les sections
          </Button>
        </div>
      ) : null}

      <Dialog open={moduleSettingsOpen} onOpenChange={(open) => {
        if (open) openModuleSettingsDialog();
        else closeModuleSettingsDialog();
      }}>
        <DialogContent className="!my-0 !flex max-h-[calc(100dvh-2rem)] !max-w-6xl flex-col gap-4 overflow-hidden p-4 sm:p-6">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <DialogTitle>{moduleSettings?.setupCompletedAt === null ? "Configurons ton Livret coureur" : "Sections du Livret coureur"}</DialogTitle>
              <ContextualHelp text="Activez uniquement les sections utiles. Masquer une section conserve ses informations." />
            </div>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            {([
              {
                scope: "edition" as const,
                title: "Sections communes à l’édition",
                description: "Un seul réglage pour l’événement : il s’applique automatiquement à tous les formats de cette édition.",
              },
              {
                scope: "race" as const,
                title: activeRace ? `Sections du format ${activeRace.name}` : "Sections propres aux formats",
                description: activeRace
                  ? `Ces réglages concernent uniquement le format ${activeRace.name}.`
                  : "Depuis la vue événement, une modification est appliquée à tous les formats existants de l’édition.",
              },
            ]).map((group) => {
              const groupChoices = visibleModuleChoices.filter((module) => module.scope === group.scope);
              if (groupChoices.length === 0) return null;
              return (
                <section key={group.scope} className="space-y-3 rounded-xl border border-border bg-muted/20 p-3 sm:p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{group.title}</h3>
                    <ContextualHelp text={group.description} />
                  </div>
                  {(["active", "inactive", "draftOnly"] as const).map((state) => {
                    const choices = groupChoices.filter((module) => module.state === state);
                    if (choices.length === 0) return null;
                    return (
                      <div key={state} className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {state === "active" ? "Incluses avec ton offre" : state === "inactive" ? "Masquées" : "Brouillon privé"}
                        </h4>
                        <div className="grid gap-2 sm:grid-cols-2 min-[900px]:grid-cols-3">
                          {choices.map((module) => (
                            <div key={module.key} className="flex min-h-20 items-center justify-between gap-3 rounded-lg border border-border bg-background p-3">
                              <div className="min-w-0">
                                <div className="flex items-baseline justify-between gap-3">
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-sm font-medium text-foreground">{module.label}</p>
                                    <ContextualHelp text={module.description} />
                                  </div>
                                  {state === "draftOnly" ? <span className="shrink-0 text-[11px] text-muted-foreground">{ORGANIZER_TIER_LABEL[module.minimumTier]}</span> : null}
                                </div>
                                {module.mixed ? <p className="mt-1 text-[11px] font-medium text-amber-700">Réglages différents selon les formats</p> : null}
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={module.enabled}
                                aria-label={`${module.enabled ? "Masquer" : "Activer"} ${module.label}`}
                                disabled={moduleSettingsSaving || (module.scope === "race" && websiteImportExistingRaces.length === 0)}
                                onClick={() => stageModuleSetting(module.key, !module.enabled, module.persistedEnabled)}
                                className={`relative h-6 w-11 shrink-0 rounded-full transition ${module.enabled ? "bg-brand" : "bg-muted"} disabled:cursor-wait disabled:opacity-50`}
                              >
                                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${module.enabled ? "left-[22px]" : "left-0.5"}`} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
          {moduleSettingsSaving ? (
            <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-md border border-brand-border bg-brand/10 px-3 py-2 text-sm font-medium text-brand">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" aria-hidden="true" />
              Enregistrement des sections en cours…
            </div>
          ) : moduleSettingsChangesCount > 0 ? (
            <p className="text-sm font-medium text-amber-700" aria-live="polite">
              {moduleSettingsChangesCount} modification{moduleSettingsChangesCount > 1 ? "s" : ""} en attente d’enregistrement.
            </p>
          ) : null}
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" onClick={closeModuleSettingsDialog} disabled={moduleSettingsSaving}>
              {moduleSettings?.setupCompletedAt === null ? "Plus tard" : "Annuler"}
            </Button>
            <Button
              type="button"
              onClick={() => void (moduleSettings?.setupCompletedAt === null ? completeModuleSetup() : saveModuleSettings())}
              disabled={moduleSettingsSaving || (moduleSettingsChangesCount === 0 && moduleSettings?.setupCompletedAt !== null)}
            >
              {moduleSettingsSaving
                ? "Enregistrement…"
                : moduleSettings?.setupCompletedAt === null
                  ? "Enregistrer et terminer"
                  : `Sauvegarder${moduleSettingsChangesCount > 0 ? ` (${moduleSettingsChangesCount})` : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className={cn(
        "min-w-0 rounded-lg min-[1320px]:col-start-2 min-[1320px]:row-start-1",
        (activeModule === "formats" || activeModule === "event" || activeModule === "branding") && "min-[1320px]:col-span-2"
      )}>
        <CardHeader
          id="organizer-onboarding-editor"
          tabIndex={-1}
          className="relative flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 rounded-t-lg bg-[radial-gradient(circle_at_15%_120%,hsl(var(--brand)/0.08),transparent_42%)]"
        >
          {/* Only the watermark is clipped: clipping the header itself hid the format actions menu. */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-lg">
            <svg viewBox="0 0 320 96" className="absolute right-0 top-0 h-full w-80 text-brand opacity-[0.08]">
              <path d="M8 75c35-50 67 18 105-24s74 19 112-14 61 5 87-27M28 91c28-38 61 5 91-19s62 18 94-10 64 9 94-20M76 8c19 20 34 21 52 4s39-8 55 8 41 18 60-2" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </span>
          <SectionHeader
            title={activeRace && activeModule === "bibPickup"
                ? `Retrait dossard - ${activeRace.name}`
                : activeRace && activeModule === "equipment"
                  ? `Matériel - ${activeRace.name}`
                : activeRace && activeModule === "access"
                  ? `Accès - ${activeRace.name}`
                  : getModuleTitle(activeModule)}
            description={activeModule !== "formats" ? (activeRace && activeModule === "bibPickup"
                  ? "Par défaut, ce format utilise le retrait commun de l'événement."
                  : activeRace && activeModule === "equipment"
                    ? "Par défaut, ce format utilise le matériel commun de l'événement."
                  : activeRace && activeModule === "access"
                    ? "Par défaut, ce format utilise les accès communs de l'événement."
                    : getModuleDescription(activeModule)) : undefined}
            icon={<OrganizerModuleIcon moduleId={activeModule} />}
            status={<div className="flex flex-wrap items-center gap-2"><SaveStatus
              state={autosaveState}
              savedAt={lastAutosavedAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              onRetry={() => { setAutosaveState("idle"); saveCurrentScopeInBackground(); }}
            />{activeModuleChoice?.state === "draftOnly" ? (
                <span className="rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground" title={`Cette section restera privée jusqu’au passage à ${ORGANIZER_TIER_LABEL[activeModuleChoice.minimumTier]}.`}>
                  Privé · {ORGANIZER_TIER_LABEL[activeModuleChoice.minimumTier]}
                </span>
              ) : null}{activeModule === "formats" && activeRace ? <details className="relative z-20">
              <summary aria-label="Actions du format" className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-md border border-border bg-card text-lg font-bold marker:content-none">⋯</summary>
              <div className="absolute left-0 top-11 z-20 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-card p-2 shadow-xl sm:left-auto sm:right-0">
                <Button type="button" variant="ghost" onClick={() => setDestructiveConfirmation("race")} disabled={status === "saving" || status === "uploading"} className="w-full justify-start text-red-700 hover:bg-red-50 hover:text-red-800">Supprimer ce format</Button>
              </div>
            </details> : null}</div>}
          />
        </CardHeader>
        <CardContent className="px-3 pb-4 sm:px-6 sm:pb-6">
          {!eventDetail || !eventDraft ? (
            <p className="text-sm text-muted-foreground">Chargement de l&apos;événement...</p>
          ) : activeModule === "event" ? (
            <EventInfoEditor
              eventForm={eventForm}
              onChange={updateEventForm}
              onUploadImage={uploadEventImage}
              status={status}
            />
          ) : activeModule === "formats" ? (
            <div className="space-y-4">
              {activeRace?.data_status === "draft" ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Brouillon masqué du catalogue. À compléter : {(activeRace.missing_required_fields ?? []).map(
                    (field) => WEBSITE_IMPORT_REQUIRED_FIELD_LABELS[field] ?? field
                  ).join(", ") || "informations minimales"}.
                </p>
              ) : null}
              <FormatsEditor
                activeTab={activeTab}
                activeRace={activeRace}
                raceForm={raceForm}
                newRaceForm={newRaceForm}
                newRaceImageName={newRaceImageFile?.name ?? null}
                newRaceGpxName={newRaceGpxFile?.name ?? null}
                onRaceFormChange={(next) => updateRaceForm(next, "formats")}
                onNewRaceFormChange={setNewRaceForm}
                onCreateRace={createRace}
                onUploadRaceImage={(event) => {
                  void uploadRaceImage(event);
                }}
                onSelectNewRaceImage={selectNewRaceImage}
                onSelectNewRaceGpx={selectNewRaceGpx}
                onUploadGpx={uploadGpx}
                onDeleteGpx={() => {
                  setDestructiveConfirmation("gpx");
                }}
                gpxPreview={gpxPreview}
                status={status}
                editionStartDate={eventForm.editionStartDate}
                eventLocationText={eventForm.location}
                eventLocation={eventForm.organizerDetails.eventLocation}
              />
              {activeRace ? (
                <CourseTerrainBlock
                  raceId={activeRace.id}
                  headers={authHeaders}
                  readOnly={status === "saving" || status === "uploading"}
                  gpxKey={`${activeRace.gpx_storage_path ?? "none"}:${gpxPreview?.stats?.distanceKm ?? ""}`}
                  onNotify={showToast}
                />
              ) : null}
            </div>
          ) : activeModule === "aidStations" ? (
            activeRace && !activeRaceSidecarsReady ? (
              <div className="space-y-3" role="status" aria-label="Chargement des points de course"><div className="h-12 animate-pulse rounded-md bg-muted" /><div className="h-32 animate-pulse rounded-md bg-muted/70" /><span className="sr-only">Chargement des points de course…</span></div>
            ) : (
              <AidStationsEditor
              activeRace={activeRace}
              aidStations={aidStations}
              supporterPoints={supporterPoints}
              supporterPointsEnabled={Boolean(activeRace && (moduleSettings?.races[activeRace.id]?.supporter_points ?? true))}
              gpxPreview={gpxPreview}
              participationMode={raceForm.participationMode}
              relayPoints={relayPoints}
              startTime={currentStartTime}
              startWaveCount={currentStartWaveCount}
              finishCutoffTime={raceForm.organizerDetails.schedule.finishCutoffTime ?? ""}
              finishCutoffDayOffset={raceForm.organizerDetails.schedule.finishCutoffDayOffset}
              cutoffNote={raceForm.organizerDetails.schedule.cutoffNote ?? ""}
              scheduleNote={raceForm.organizerDetails.schedule.note ?? ""}
              startWavesSlot={(
                <StartWavesEditor
                  raceId={activeRace?.id ?? null}
                  headers={authHeaders}
                  enabled={Boolean(activeRace && moduleSettings?.races[activeRace.id]?.start_waves)}
                  onSummaryChange={handleStartWaveSummaryChange}
                />
              )}
              expandedStationKey={expandedStationKey}
              onExpandedStationKeyChange={setExpandedStationKey}
              onAddStation={(draft) => {
                const nextKey = `new-${aidStations.length}`;
                setAidStations((current) =>
                  sortAidStationsByDistance([
                    ...current,
                    {
                      name: draft.name,
                      distanceKm: draft.distanceKm,
                      waterRefill: true,
                      solidRefill: true,
                      assistanceAllowed: true,
                      notes: "",
                      organizerDetails: syncAidStationWithGpxPreview(
                        {
                          name: draft.name,
                          distanceKm: draft.distanceKm,
                          waterRefill: true,
                          solidRefill: true,
                          assistanceAllowed: true,
                          notes: "",
                          organizerDetails: cloneJson(defaultOrganizerAidStationDetails),
                        },
                        gpxPreview
                      ).organizerDetails,
                    },
                  ])
                );
                setExpandedStationKey(nextKey);
                markDirty("aidStations");
              }}
              onAddRelayPoint={() => {
                const finishDistance = Math.max(0.2, raceForm.distanceKm);
                const lastDistance = Math.max(0, ...relayPoints.map((point) => point.distanceKm));
                const suggestedDistance = lastDistance > 0
                  ? lastDistance + Math.max(0.1, (finishDistance - lastDistance) / 2)
                  : finishDistance / 2;
                const distanceKm = Math.min(finishDistance - 0.1, Math.max(0.1, suggestedDistance));
                setRelayPoints((current) => [
                  ...current,
                  {
                    name: `Point de relais ${current.length + 1}`,
                    distanceKm,
                    raceAidStationId: null,
                    handoverTime: "",
                    cutoffTime: "",
                    notes: "",
                  },
                ]);
                markDirty("aidStations");
              }}
              onAddSupporterPoint={() => {
                setSupporterPoints((current) => [
                  ...current,
                  {
                    name: `Point supporter ${current.length + 1}`,
                    distanceKm: null,
                    encouragementAllowed: true,
                    assistanceAllowed: false,
                    accessLabel: "",
                    latitude: null,
                    longitude: null,
                    googleMapsUrl: null,
                    accessOnCourse: false,
                    accessNote: "",
                    planUrl: "",
                  },
                ]);
                markDirty("aidStations");
              }}
              onUpdateRelayPoint={(index, point) => {
                setRelayPoints((current) => current.map((item, pointIndex) => pointIndex === index ? point : item));
                markDirty("aidStations");
              }}
              onRemoveRelayPoint={(index) => {
                setRelayPoints((current) => current.filter((_, pointIndex) => pointIndex !== index));
                markDirty("aidStations");
              }}
              onUpdateSupporterPoint={(index, point) => {
                setSupporterPoints((current) => current.map((item, pointIndex) => pointIndex === index ? point : item));
                markDirty("aidStations");
              }}
              onRemoveSupporterPoint={(index) => {
                setSupporterPoints((current) => current.filter((_, pointIndex) => pointIndex !== index));
                markDirty("aidStations");
              }}
              onToggleStationRelayPoint={(station, checked) => {
                if (!station.id) return;
                setRelayPoints((current) => checked
                  ? [
                      ...current,
                      {
                        name: station.name,
                        distanceKm: station.distanceKm,
                        raceAidStationId: station.id,
                        handoverTime: "",
                        cutoffTime: station.organizerDetails.cutoffTime ?? "",
                        notes: "",
                      },
                    ]
                  : current.filter((point) => point.raceAidStationId !== station.id));
                markDirty("aidStations");
              }}
              onStartTimeChange={(value) =>
                updateRaceForm(
                  {
                    organizerDetails: {
                      ...raceForm.organizerDetails,
                      schedule: { ...raceForm.organizerDetails.schedule, startTime: value || null },
                    },
                  },
                  "aidStations"
                )
              }
              onFinishCutoffTimeChange={(value) =>
                updateRaceForm(
                  {
                    organizerDetails: {
                      ...raceForm.organizerDetails,
                      schedule: { ...raceForm.organizerDetails.schedule, finishCutoffTime: value || null },
                    },
                  },
                  "aidStations"
                )
              }
              onFinishCutoffDayOffsetChange={(finishCutoffDayOffset) =>
                updateRaceForm(
                  { organizerDetails: { ...raceForm.organizerDetails, schedule: { ...raceForm.organizerDetails.schedule, finishCutoffDayOffset } } },
                  "aidStations"
                )
              }
              onCutoffNoteChange={(value) => updateRaceForm({ organizerDetails: { ...raceForm.organizerDetails, schedule: { ...raceForm.organizerDetails.schedule, cutoffNote: value || null } } }, "aidStations")}
              onScheduleNoteChange={(value) => updateRaceForm({ organizerDetails: { ...raceForm.organizerDetails, schedule: { ...raceForm.organizerDetails.schedule, note: value || null } } }, "aidStations")}
              onUpdateStation={updateAidStation}
              onRemoveStation={(index) => {
                const stationId = aidStations[index]?.id;
                if (stationId) {
                  setRelayPoints((current) => current.map((point) => point.raceAidStationId === stationId ? { ...point, raceAidStationId: null } : point));
                }
                setAidStations((current) => current.filter((_, stationIndex) => stationIndex !== index));
                markDirty("aidStations");
              }}
              stationProducts={stationProducts}
              productsById={productsById}
              productForm={productForm}
              productStationId={productStationId}
              onOpenProductPicker={(stationId) => {
                setProductSearch("");
                setProductPickerStationId(stationId);
              }}
              onRemoveProduct={(stationId, productId) => void removeStationProduct(stationId, productId)}
              onToggleProductForm={(stationId) => {
                setProductStationId((current) => (current === stationId ? null : stationId));
              }}
              onProductFormChange={(next) => {
                setProductForm(next);
              }}
              onCreateProduct={createStationProduct}
                status={status}
              legacyConversionContext={selectedEventId && activeEdition?.id ? { eventId: selectedEventId, editionId: activeEdition.id, headers: authHeaders } : undefined}
              />
            )
          ) : activeModule === "equipment" ? (
            <EquipmentEditor
              scope={isEventTab ? "event" : "format"}
              activeRace={activeRace}
              eventDetails={eventForm.organizerDetails}
              raceDetails={raceForm.organizerDetails}
              onEventChange={(details) => updateEventDetails(details, "equipment")}
              onRaceChange={(details) => updateRaceForm({ organizerDetails: details }, "equipment")}
              legacyConversionContext={selectedEventId && activeEdition?.id ? { eventId: selectedEventId, editionId: activeEdition.id, headers: authHeaders } : undefined}
            />
          ) : activeModule === "bibPickup" ? (
            isEventTab ? (
              <BibPickupEditor eventDetails={eventForm.organizerDetails} editionStartDate={eventForm.editionStartDate} editionEndDate={eventForm.editionEndDate} onEventChange={(details) => updateEventDetails(details, "bibPickup")} legacyConversionContext={selectedEventId && activeEdition?.id ? { eventId: selectedEventId, editionId: activeEdition.id, headers: authHeaders } : undefined} />
            ) : (
              <RaceBibPickupEditor
                activeRace={activeRace}
                eventDetails={eventForm.organizerDetails}
                raceDetails={raceForm.organizerDetails}
                editionStartDate={eventForm.editionStartDate}
                editionEndDate={eventForm.editionEndDate}
                onRaceChange={(details) => updateRaceForm({ organizerDetails: details }, "bibPickup")}
                legacyConversionContext={selectedEventId && activeEdition?.id ? { eventId: selectedEventId, editionId: activeEdition.id, headers: authHeaders } : undefined}
              />
            )
          ) : activeModule === "access" ? (
            <AccessEditor
              scope={isEventTab ? "event" : "format"}
              activeRace={activeRace}
              eventDetails={eventForm.organizerDetails}
              raceDetails={raceForm.organizerDetails}
              onEventChange={(details) => updateEventDetails(details, "access")}
              onRaceChange={(details) => updateRaceForm({ organizerDetails: details }, "access")}
              editionStartDate={eventForm.editionStartDate}
              legacyConversionContext={selectedEventId && activeEdition?.id ? { eventId: selectedEventId, editionId: activeEdition.id, headers: authHeaders } : undefined}
            />
          ) : activeModule === "products" ? (
            <ProductsEditor
              aidStations={aidStations}
              stationProducts={stationProducts}
              productsById={productsById}
              productForm={productForm}
              productStationId={productStationId}
              onOpenProductPicker={(stationId) => {
                setProductSearch("");
                setProductPickerStationId(stationId);
              }}
              onRemoveProduct={(stationId, productId) => void removeStationProduct(stationId, productId)}
              onToggleProductForm={(stationId) => {
                setProductStationId((current) => (current === stationId ? null : stationId));
              }}
              onProductFormChange={(next) => {
                setProductForm(next);
              }}
              onCreateProduct={createStationProduct}
              status={status}
            />
          ) : activeModule === "services" ? (
            <div className="space-y-6">
            <ProgrammeEditor
              items={eventForm.organizerDetails.programme}
              defaultDate={activeEdition?.start_date ?? null}
              onChange={(programme) => updateEventDetails({ ...eventForm.organizerDetails, programme }, "services")}
            />
            <EditionServicesEditor editionId={activeEdition?.id ?? null} headers={authHeaders} enabled={Boolean(moduleSettings?.edition.services)} legacy={eventForm.organizerDetails.services} onLegacyChange={(services) => updateEventDetails({ ...eventForm.organizerDetails, services }, "services")} />
            </div>
          ) : activeModule === "awards" ? (
            <AwardsEditor raceId={activeRace?.id ?? null} headers={authHeaders} enabled={Boolean(activeRace && moduleSettings?.races[activeRace.id]?.awards)} />
          ) : activeModule === "branding" && isEventTab && activeEdition?.id ? (
            <BrandingEditor
              key={activeEdition.id}
              editionId={activeEdition.id}
              eventName={eventDetail?.name ?? "Événement"}
              authHeaders={authHeaders}
              onSummaryChange={handleBrandingSummaryChange}
              onToast={showToast}
            />
          ) : activeModule === "sponsors" && isEventTab && activeEdition?.id ? (
            <div className="space-y-4">
            <SponsorsEditor
              key={activeEdition.id}
              editionId={activeEdition.id}
              authHeaders={authHeaders}
              onSummaryChange={handleSponsorSummaryChange}
              onToast={showToast}
            />
            <SponsorReportCard
              editionId={activeEdition.id}
              authHeaders={authHeaders}
              allowed={activeTier === "signature" || grantedFeatures.includes("module.sponsors")}
              onOpenPricing={() => openPricingDialog("upgrade")}
            />
            </div>
          ) : null}
        </CardContent>
      </Card>

      {completion && activeModule !== "formats" && activeModule !== "event" && activeModule !== "branding"
        ? <OrganizerProgressRail completion={completion} />
        : null}
      </div>

      <ProductPickerModal
        station={productPickerStation}
        products={catalogProducts}
        linkedProductIds={
          productPickerStationId
            ? new Set(stationProducts.filter((link) => link.aidStationId === productPickerStationId).map((link) => link.productId))
            : new Set<string>()
        }
        search={productSearch}
        onSearchChange={setProductSearch}
        onAddProduct={(productId) => {
          if (productPickerStationId) void attachCatalogProduct(productPickerStationId, productId);
        }}
        onClose={() => {
          setProductPickerStationId(null);
          setProductSearch("");
        }}
        disabled={status === "saving"}
      />

      </> : activeEdition?.id && accessToken ? (
        <div className="space-y-3">
        <Button type="button" variant="ghost" onClick={() => setDashboardView("content")}>← Revenir au contenu</Button>
        <OrganizerAnalyticsPanel
          editionId={activeEdition.id}
          accessToken={accessToken}
          access={activeEdition.analyticsAccess ?? { allowed: activeTier === "signature", source: activeTier === "signature" ? "tier" : null }}
          races={websiteImportExistingRaces}
          onOpenPricing={() => openPricingDialog("upgrade")}
        />
        </div>
      ) : (
        <p className="rounded-md border border-border bg-muted/30 p-4 text-sm text-muted-foreground">Sélectionnez une édition pour afficher ses statistiques.</p>
      )}

      <Dialog
        open={pricingDialogOpen}
        onOpenChange={(open) => {
          setPricingDialogOpen(open);
          if (!open) {
            setCheckoutError(null);
            setPricingContext(null);
            setPricingIntent("upgrade");
          }
        }}
      >
        <DialogContent className="!my-0 !flex max-h-[calc(100dvh-2rem)] w-[min(96vw,64rem)] !max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:!my-4 sm:max-h-[calc(100dvh-4rem)] sm:p-0">
          <div className="shrink-0 border-b border-border px-5 py-5 sm:px-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <DialogHeader className="space-y-2 sm:max-w-2xl">
                <DialogTitle className="text-xl sm:text-2xl">
                  {pricingIntent === "notification"
                    ? "Débloquer les notifications coureurs"
                    : pricingIntent === "publication" && pricingContext?.tier === "visibility"
                      ? "Publier cette édition"
                      : "Faire évoluer cette édition"}
                </DialogTitle>
                <DialogDescription className="leading-5">
                  {pricingIntent === "notification"
                    ? "Les notifications sont disponibles avec les offres Complet et Signature. L’achat couvre cette édition et tous ses formats présents ou futurs."
                    : pricingIntent === "publication"
                      ? `Ton brouillon utilise des contenus jusqu’à ${ORGANIZER_TIER_LABEL[requiredPublicationTier]}. Tu peux choisir une offre inférieure : les sections non incluses resteront privées, sans être supprimées.`
                      : "Un achat unique pour cette édition et tous ses formats présents ou futurs. Prix HT, TVA calculée par Stripe."}
                </DialogDescription>
              </DialogHeader>
              {pricingContext ? (
                <div className="shrink-0 rounded-lg border bg-muted/40 px-4 py-2.5 sm:min-w-56 sm:text-right">
                  <p className="font-semibold text-foreground">{pricingContext.eventName}</p>
                  <p className="text-sm text-muted-foreground">Édition {pricingContext.editionYear}</p>
                </div>
              ) : null}
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6" tabIndex={0}>
            {checkoutError ? (
              <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {checkoutError}
              </p>
            ) : null}
            {pricingIntent === "publication" && privateDraftCount > 0 ? (
              <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
                <p className="font-medium text-foreground">Sections qui dépassent l’offre actuelle</p>
                <p className="mt-1 text-muted-foreground">
                  {[...privateDraftModules.map((module) => module.label), ...(privateDraftAdvancedCount > 0 ? ["Options propres au format"] : [])].join(" · ")}
                </p>
              </div>
            ) : null}
            <div className="grid items-stretch gap-4 md:grid-cols-3">
              {paidOrganizerTiers
                .filter((tier) =>
                  (!pricingContext || ORGANIZER_TIER_RANK[tier] > ORGANIZER_TIER_RANK[pricingContext.tier]) &&
                  (pricingIntent !== "notification" || ORGANIZER_TIER_RANK[tier] >= ORGANIZER_TIER_RANK.complete)
                )
                .map((tier) => {
                  const currentPrice = pricingContext?.tier === "visibility" || !pricingContext
                    ? 0
                    : ORGANIZER_TIER_PRICE_EUR[pricingContext.tier];
                  const amount = ORGANIZER_TIER_PRICE_EUR[tier] - currentPrice;
                  const excludedCount = visibleModuleChoices.filter(
                    (module) => usedModuleKeys.includes(module.key) && ORGANIZER_TIER_RANK[module.minimumTier] > ORGANIZER_TIER_RANK[tier],
                  ).length + (ORGANIZER_TIER_RANK[tier] < ORGANIZER_TIER_RANK.complete ? usedAdvancedGroups.length : 0);
                  const publishesEverything = excludedCount === 0;
                  return (
                    <Card key={tier} className={`flex h-full flex-col ${tier === requiredPublicationTier ? "border-brand shadow-sm" : ""}`}>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <span>{ORGANIZER_TIER_LABEL[tier]}</span>
                          <span className="text-base font-semibold text-brand">{amount} € HT</span>
                        </CardTitle>
                        <CardDescription>{ORGANIZER_OFFER_DETAILS[tier].description}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-5">
                        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                          {ORGANIZER_OFFER_DETAILS[tier].features.map((feature) => <li key={feature}>{feature}</li>)}
                        </ul>
                        {pricingIntent === "publication" && excludedCount > 0 ? (
                          <p className="text-xs text-muted-foreground">{excludedCount} section{excludedCount > 1 ? "s" : ""} restera{excludedCount > 1 ? "ont" : ""} en brouillon.</p>
                        ) : null}
                        <Button type="button" variant={tier === requiredPublicationTier ? "default" : "outline"} className="mt-auto w-full" onClick={() => void startCheckout(tier)} disabled={checkoutTarget !== null}>
                          {checkoutTarget === tier
                            ? "Ouverture de Stripe…"
                            : pricingIntent === "publication" && publishesEverything
                              ? `Publier tout avec ${ORGANIZER_TIER_LABEL[tier]} · +${amount} € HT`
                              : `Choisir ${ORGANIZER_TIER_LABEL[tier]} · ${amount} € HT`}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
            {pricingIntent === "publication" && activeTier !== "visibility" && privateDraftCount > 0 && activeRace ? (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setPricingDialogOpen(false);
                  void publishEditionRacebooks();
                }}
              >
                Rester en {ORGANIZER_TIER_LABEL[activeTier]} et conserver {privateDraftCount} section{privateDraftCount > 1 ? "s" : ""} en brouillon
              </Button>
            ) : null}
            {isAdmin && pricingContext ? (
              <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="space-y-1">
                  <h3 className="font-semibold text-foreground">Administration</h3>
                  <p className="text-sm leading-5 text-muted-foreground">
                    Le pack, son origine (dont Offert) et les modules offerts de cette édition se gèrent depuis la console d’administration.
                  </p>
                </div>
                <a
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-border bg-card px-3 text-sm font-medium text-brand transition hover:border-brand-border hover:bg-brand-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  href={`/admin/organizers?edition=${encodeURIComponent(pricingContext.editionId)}`}
                >
                  Gérer le pack dans l’admin
                </a>
              </section>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <OnboardingOverlay
        open={organizerOnboardingOpen}
        step={organizerOnboardingStep}
        copy={ORGANIZER_ONBOARDING_COPY}
        targetId={ORGANIZER_ONBOARDING_TARGETS[organizerOnboardingStep] ?? null}
        onClose={closeOrganizerOnboarding}
        onNext={nextOrganizerOnboardingStep}
        onPrevious={previousOrganizerOnboardingStep}
        secondaryFinishAction={{
          label: "Terminer",
          onClick: closeOrganizerOnboarding,
        }}
      />

      <Dialog open={eventUpdatesDialogOpen} onOpenChange={setEventUpdatesDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notifier les coureurs</DialogTitle>
            <DialogDescription>
              {eventFavoriteCount === null
                ? "Charge le nombre de favoris et publie une mise à jour visible côté coureur."
                : `${eventFavoriteCount} ${eventFavoriteCount === 1 ? "coureur suit" : "coureurs suivent"} cette course. Le message sera aussi ajouté à l'historique public de l'événement.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="organizer-update-audience" className="text-sm font-medium text-foreground">
                Notification concernée
              </label>
              <SelectField
                id="organizer-update-audience"
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={eventUpdateRaceId ?? ""}
                onValueChange={(value) => setEventUpdateRaceId(value || null)}
                options={[
                  { value: "", label: `Tout l’événement — ${eventDetail?.name ?? "Événement"}` },
                  ...eventUpdateRaceOptions.map((race) => ({ value: race.id, label: `Format — ${race.name}` })),
                ]}
              />
              <p className="text-xs text-muted-foreground">
                Le titre de la notification affichera le nom de l’événement ou celui du format choisi.
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="organizer-update-message" className="text-sm font-medium text-foreground">
                Message
              </label>
              <textarea
                id="organizer-update-message"
                className="min-h-28 w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={eventUpdateMessage}
                maxLength={MAX_UPDATE_MESSAGE_LENGTH}
                placeholder="Nouvelle information sur les retraits de dossard !"
                onChange={(event) => {
                  setEventUpdateMessage(event.target.value);
                  if (eventUpdateError) setEventUpdateError(null);
                }}
              />
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className={eventUpdateError ? "font-medium text-red-700" : "text-muted-foreground"}>
                  {eventUpdateError ?? "Conseil: garde un message court et actionnable."}
                </span>
                <span className="text-muted-foreground">
                  {eventUpdateMessage.trim().length}/{MAX_UPDATE_MESSAGE_LENGTH}
                </span>
              </div>
            </div>

            {eventUpdates.length > 0 ? (
              <div className="space-y-2 rounded-md border border-border/70 bg-background/70 p-3">
                <p className="text-sm font-semibold text-foreground">Dernières mises à jour publiées</p>
                <div className="space-y-2">
                  {eventUpdates.slice(0, 3).map((update) => (
                    <div key={update.id} className="relative rounded-md border border-border/60 bg-card p-3 pr-10">
                      <button
                        type="button"
                        className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Supprimer ce message"
                        title="Supprimer ce message"
                        disabled={eventUpdateDeletingId !== null}
                        onClick={() => setEventUpdateDeleteConfirmation(update)}
                      >
                        {eventUpdateDeletingId === update.id ? "…" : "×"}
                      </button>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {update.race_id
                          ? eventDetail?.races.find((race) => race.id === update.race_id)?.name ?? "Format"
                          : eventDetail?.name ?? "Événement"}
                      </p>
                      <p className="text-sm text-foreground">{update.message}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatUpdateDate(update.created_at)}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEventUpdatesDialogOpen(false)}
              disabled={eventUpdateSending || eventUpdateDeletingId !== null}
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={() => void submitEventUpdate()}
              disabled={eventUpdateSending || eventUpdateDeletingId !== null || !selectedEventId}
            >
              {eventUpdateSending ? "Envoi..." : "Envoyer la notification"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={websiteImportOpen}
        onOpenChange={(open) => {
          if (!open) void closeWebsiteImportDialog();
          else setWebsiteImportOpen(true);
        }}
      >
        <DialogContent
          className={
            websiteImportWorkflow
              ? "!my-0 !flex h-[calc(100dvh-2rem)] min-h-0 w-[min(96vw,72rem)] !max-w-[72rem] flex-col overflow-hidden sm:h-[90dvh]"
              : "!flex max-h-[85dvh] min-h-0 w-[min(92vw,40rem)] !max-w-[40rem] flex-col overflow-hidden"
          }
        >
          <DialogHeader className="shrink-0">
            <DialogTitle>Importer les informations officielles</DialogTitle>
            <DialogDescription>
              {!websiteImportWorkflow
                ? "Lecture assistée de tes pages et documents officiels. Tu confirmeras d’abord les formats, puis chaque information : rien n’est publié sans ton accord."
                : websiteImportWorkflow.step === "formats"
                  ? "Confirme le nombre de formats avant de créer les brouillons et d’analyser leurs informations."
                  : "Valide les informations champ par champ à partir de leurs sources et preuves."}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain pr-2" tabIndex={0}>
            <div className="space-y-4 pb-2">
              {!websiteImportWorkflow ? (
                <>
                  <div className="space-y-1">
                    <label htmlFor="organizer-website-import-url" className="text-sm font-medium text-foreground">
                      URL générale de l’événement
                    </label>
                    <input
                      id="organizer-website-import-url"
                      type="url"
                      className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={websiteImportUrl}
                      placeholder="https://..."
                      onChange={(event) => setWebsiteImportUrl(event.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Le site général aide à découvrir les formats et les informations communes.
                    </p>
                  </div>

                  <div className="space-y-2 rounded-md border border-border/60 bg-muted/20 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">URLs officielles supplémentaires</p>
                        <p className="text-xs text-muted-foreground">
                          Optionnel : ajoute une page événement, règlement, programme, logistique, inscription, archive ou format.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-8 px-3 text-xs"
                        onClick={() => setWebsiteImportFormatUrls((urls) => [...urls, ""])}
                        disabled={websiteImportFormatUrls.length >= 12}
                      >
                        Ajouter une URL
                      </Button>
                    </div>
                    {websiteImportFormatUrls.map((formatUrl, index) => (
                      <div key={`website-import-format-url-${index}`} className="flex gap-2">
                        <input
                          aria-label={`URL officielle supplémentaire ${index + 1}`}
                          type="url"
                          className="h-10 min-w-0 flex-1 rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={formatUrl}
                          placeholder={`https://.../page-officielle-${index + 1}`}
                          onChange={(event) =>
                            setWebsiteImportFormatUrls((urls) =>
                              urls.map((currentUrl, currentIndex) => currentIndex === index ? event.target.value : currentUrl)
                            )
                          }
                        />
                        {websiteImportFormatUrls.length > 1 ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 px-3 text-xs"
                            onClick={() => setWebsiteImportFormatUrls((urls) => urls.filter((_, currentIndex) => currentIndex !== index))}
                            aria-label={`Retirer l’URL officielle supplémentaire ${index + 1}`}
                          >
                            Retirer
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 rounded-md border border-border/60 bg-muted/20 p-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">Documents officiels</p>
                      <p className="text-xs text-muted-foreground">Règlement, roadbook, programme, PDF ou images · 25 Mo maximum par document.</p>
                    </div>
                    <MultiFileField
                      label="Ajouter des documents officiels"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      value={websiteImportDocuments}
                      maxSizeLabel="PDF, JPEG, PNG ou WebP · 25 Mo maximum par document · 8 documents maximum"
                      onChange={(files) => {
                        const unsupportedFile = files.find((file) => !isOrganizerImportDocumentMimeType(file.type));
                        if (unsupportedFile) {
                          setWebsiteImportError(`Le format du document ${unsupportedFile.name} n’est pas pris en charge.`);
                          return;
                        }
                        const invalidFile = files.find((file) => file.size > WEBSITE_IMPORT_MAX_DOCUMENT_BYTES);
                        if (invalidFile) {
                          setWebsiteImportError(`Le document ${invalidFile.name} dépasse la limite de 25 Mo.`);
                          return;
                        }
                        if (files.length > 8) {
                          setWebsiteImportError("Ajoute au maximum 8 documents.");
                          return;
                        }
                        setWebsiteImportDocuments(files);
                        setWebsiteImportError(null);
                      }}
                      onRemove={(file) => {
                        setWebsiteImportDocuments((files) => files.filter((candidate) => candidate !== file));
                        setWebsiteImportError(null);
                      }}
                    />
                    {websiteImportUploadProgress ? (
                      <div className="space-y-1" aria-live="polite">
                        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                          <span className="truncate">
                            Envoi {websiteImportUploadProgress.fileIndex + 1}/{websiteImportUploadProgress.fileCount} · {websiteImportUploadProgress.fileName}
                          </span>
                          <span>{websiteImportUploadProgress.percentage}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={websiteImportUploadProgress.percentage}>
                          <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${websiteImportUploadProgress.percentage}%` }} />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {websiteImportReading ? (
                    <div className="space-y-1 rounded-md border border-primary/25 bg-primary/5 p-3" aria-live="polite">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">{websiteImportWaiting.title}</p>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{websiteImportWaiting.elapsed}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{websiteImportWaiting.detail}</p>
                      <p className="text-xs text-muted-foreground">
                        Si tu annules maintenant, la lecture déjà lancée peut quand même compter dans tes analyses du jour.
                      </p>
                    </div>
                  ) : null}

                  {websiteImportQuotaLine.text ? (
                    <p className={websiteImportQuotaLine.canLaunch ? "text-xs text-muted-foreground" : "rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"}>
                      {websiteImportQuotaLine.text}
                    </p>
                  ) : null}
                </>
              ) : null}

              {websiteImportError ? (
                <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">{websiteImportError}</p>
              ) : null}

              {websiteImportWorkflow?.step === "formats" && websiteImportWorkflow.sourceAudit?.length ? (
                <details className="rounded-md border border-border/70 bg-card px-3 py-2 text-xs text-foreground" open>
                  <summary className="cursor-pointer font-medium">
                    Sources analysées ({websiteImportWorkflow.sourceAudit.length})
                  </summary>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {websiteImportWorkflow.sourceAudit.map((source, index) => (
                      <div key={`${source.sourceUrl ?? source.title ?? "source"}-${index}`} className="rounded-md border border-border/60 bg-muted/20 p-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            {source.sourceUrl ? (
                              <a className="break-all font-medium text-primary underline-offset-2 hover:underline" href={source.sourceUrl} target="_blank" rel="noreferrer">
                                {source.title || source.sourceUrl}
                              </a>
                            ) : (
                              <p className="font-medium">{source.title || "Document officiel"}</p>
                            )}
                            <p className="text-muted-foreground">{source.roleLabel}</p>
                          </div>
                          {!source.verifiable ? (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-900">
                              Scan · à vérifier
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {source.assertionCount === 0
                            ? "Aucune information retenue"
                            : `${source.assertionCount} information${source.assertionCount > 1 ? "s" : ""} relevée${source.assertionCount > 1 ? "s" : ""}`}
                          {source.editionYear ? ` · édition ${source.editionYear}` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}

              {websiteImportWorkflow && "warnings" in websiteImportWorkflow && websiteImportWorkflow.warnings?.length ? (
                <details className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <summary className="cursor-pointer font-medium">
                    Points à vérifier ({websiteImportWorkflow.warnings.length})
                  </summary>
                  <div className="mt-2 space-y-1">
                    {websiteImportWorkflow.warnings.map((warning, index) => <p key={`${warning}-${index}`}>{warning}</p>)}
                  </div>
                </details>
              ) : null}

              {websiteImportWorkflow?.step === "formats" ? (
                <WebsiteImportFormatDiscoveryReview
                  workflow={websiteImportWorkflow}
                  decisions={websiteImportFormatDecisions}
                  existingRaces={websiteImportExistingRaces}
                  onChange={updateWebsiteImportFormatDecision}
                  onAddManual={addManualWebsiteImportFormat}
                  onMerge={mergeWebsiteImportFormatDecision}
                  onSeparate={separateWebsiteImportCandidate}
                  onRemove={removeWebsiteImportFormatDecision}
                />
              ) : null}

              {websiteImportWorkflow?.step === "fields" ? (
                <div className="space-y-3 rounded-lg border border-border/70 bg-card p-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Formats confirmés</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Les nouveaux formats existent maintenant comme brouillons masqués. L’analyse des champs peut être relancée sans les recréer.
                    </p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {websiteImportWorkflow.confirmedFormats.map((format) => (
                      <div key={format.raceId} className="rounded-md border border-border/60 bg-background p-3">
                        <p className="text-sm font-medium text-foreground">{format.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {format.missingRequiredFields.length > 0
                            ? `Brouillon · ${format.missingRequiredFields.map((field) => WEBSITE_IMPORT_REQUIRED_FIELD_LABELS[field] ?? field).join(", ")} à compléter`
                            : "Informations minimales complètes"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {websiteImportWorkflow?.step === "review" ? (
                <WebsiteImportFieldReview
                  workflow={websiteImportWorkflow}
                  selections={websiteImportFieldSelections}
                  onSelectionChange={(key, selection) =>
                    setWebsiteImportFieldSelections((current) => ({ ...current, [key]: selection }))
                  }
                />
              ) : null}
            </div>
          </div>

          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => void closeWebsiteImportDialog()}
              disabled={websiteImportBusyAction !== null && websiteImportBusyAction !== "discover"}
            >
              {websiteImportBusyAction === "discover" && websiteImportUploadProgress ? "Annuler l’envoi" : "Annuler"}
            </Button>
            {!websiteImportWorkflow ? (
              <Button
                type="button"
                onClick={() => void discoverWebsiteImport()}
                disabled={websiteImportBusyAction !== null || !websiteImportQuotaLine.canLaunch}
              >
                {websiteImportBusyAction === "discover"
                  ? websiteImportUploadProgress
                    ? `Envoi ${websiteImportUploadProgress.percentage}%`
                    : "Lecture en cours…"
                  : "Découvrir les formats"}
              </Button>
            ) : websiteImportWorkflow.step === "formats" ? (
              <Button
                type="button"
                onClick={() => void confirmWebsiteImportFormats()}
                disabled={websiteImportBusyAction !== null || !websiteImportFormatDecisions.some((decision) => decision.mode !== "ignore")}
              >
                {websiteImportBusyAction === "confirm" ? "Création des brouillons..." : "Confirmer les formats"}
              </Button>
            ) : websiteImportWorkflow.step === "fields" ? (
              <Button
                type="button"
                onClick={() => void analyzeWebsiteImportFields(websiteImportWorkflow.sessionId)}
                disabled={websiteImportBusyAction !== null}
              >
                {websiteImportBusyAction === "analyze" ? "Analyse..." : "Relancer l’analyse des champs"}
              </Button>
            ) : (
              <Button type="button" onClick={() => void applyWebsiteImport()} disabled={websiteImportBusyAction !== null}>
                {websiteImportBusyAction === "apply" ? "Application..." : "Appliquer les choix"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}

