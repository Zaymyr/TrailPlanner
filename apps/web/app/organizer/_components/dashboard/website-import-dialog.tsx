"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "../../../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../../components/ui/dialog";
import { WEBSITE_IMPORT_REQUIRED_FIELD_LABELS } from "./constants";
import { MultiFileField } from "./form-kit";
import {
  isOrganizerImportDocumentMimeType,
  removeTemporaryOrganizerImportDocuments,
  uploadTemporaryOrganizerImportDocuments,
  WEBSITE_IMPORT_MAX_DOCUMENT_BYTES,
  type OrganizerImportDocumentReference,
  type OrganizerImportUploadProgress,
} from "./organizer-import-documents";
import type {
  RaceFormat,
  WebsiteImportDiscoveryResponse,
  WebsiteImportFieldSelection,
  WebsiteImportFormatDecision,
  WebsiteImportQuota,
  WebsiteImportReviewWorkflow,
  WebsiteImportWorkflow,
} from "./types";
import {
  trackWebsiteImportAllowanceExhausted,
  trackWebsiteImportApplied,
  trackWebsiteImportFailed,
  trackWebsiteImportFormatsFound,
  trackWebsiteImportStarted,
} from "./website-import-analytics";
import {
  buildInitialWebsiteImportFieldSelections,
  buildInitialWebsiteImportFormatDecisions,
  WebsiteImportFieldReview,
  WebsiteImportFormatDiscoveryReview,
} from "./website-import-review-details";
import { describeWebsiteImportQuota, describeWebsiteImportWaiting } from "./website-import-status";

type WebsiteImportDialogProps = {
  initialUrl: string;
  eventId: string;
  editionId: string | null;
  editionYear: string;
  /** Formats of the open edition, offered as targets for the detected ones. */
  existingRaces: RaceFormat[];
  userId: string | null;
  authHeaders: Record<string, string>;
  getAccessToken: () => string | null;
  organizerFetch: (input: string, init?: RequestInit) => Promise<Response>;
  /** Saves the edits in progress; the import is not applied when it fails. */
  onBeforeApply: () => Promise<boolean>;
  /** The import wrote formats or fields: reload the event. */
  onDataChanged: () => Promise<void>;
  onClose: () => void;
  onToast: (type: "success" | "error", message: string) => void;
};

/** Assisted import of the official pages and documents. Mounted while open, so each opening starts blank. */
export function WebsiteImportDialog({
  initialUrl,
  eventId,
  editionId,
  editionYear,
  existingRaces,
  userId,
  authHeaders,
  getAccessToken,
  organizerFetch,
  onBeforeApply,
  onDataChanged,
  onClose,
  onToast,
}: WebsiteImportDialogProps) {
  const [websiteImportUrl, setWebsiteImportUrl] = useState(initialUrl);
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
  const websiteImportAbortRef = useRef<AbortController | null>(null);
  useEffect(() => () => websiteImportAbortRef.current?.abort(), []);

  // The allowance is read each time the dialog opens, and again after a failed or cancelled
  // analysis (a failure gives its slot back). Unknown allowance: nothing shown, the server decides.
  useEffect(() => {
        const controller = new AbortController();
    void (async () => {
      try {
        const response = await organizerFetch(`/api/organizer/events/${eventId}/website-import`, {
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
  }, [authHeaders, eventId, organizerFetch, websiteImportQuotaRefresh]);

  useEffect(() => {
    // Only when the source step (and its disabled launch) is on screen, not after a third analysis succeeded.
    if (websiteImportWorkflow !== null || websiteImportExhaustedTrackedRef.current) return;
    if (!websiteImportQuota || websiteImportQuota.exempt || websiteImportQuota.remaining > 0) return;
    websiteImportExhaustedTrackedRef.current = true;
    trackWebsiteImportAllowanceExhausted(
      { eventId, editionYear },
      { trigger: "dialog_opened", limit: websiteImportQuota.limit }
    );
  }, [editionYear, eventId, websiteImportQuota, websiteImportWorkflow]);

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

  const discoverWebsiteImport = async () => {
    if (!editionId) {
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

    const analyticsContext = { eventId, editionYear };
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
        const accessToken = getAccessToken();
        if (!userId || !accessToken) throw new Error("Session organisateur introuvable.");
        uploadedDocuments = await uploadTemporaryOrganizerImportDocuments({
          documents: websiteImportDocuments,
          userId,
          accessToken,
          signal: controller.signal,
          onProgress: setWebsiteImportUploadProgress,
        });
        // The upload is done: from here the dialog shows the reading status instead of the upload bar.
        setWebsiteImportUploadProgress(null);
      }
      setWebsiteImportReadingStarted(true);
      const response = await organizerFetch(`/api/organizer/events/${eventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          action: "discover-formats",
          url,
          additionalUrls,
          documents: uploadedDocuments,
          editionId,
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
        buildInitialWebsiteImportFormatDecisions(data.workflow.candidates, existingRaces)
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
      if (!discoverySucceeded) await removeTemporaryOrganizerImportDocuments(uploadedDocuments, getAccessToken() ?? "");
      if (websiteImportAbortRef.current === controller) {
        websiteImportAbortRef.current = null;
        setWebsiteImportBusyAction(null);
        setWebsiteImportUploadProgress(null);
        setWebsiteImportReadingStarted(false);
      }
    }
  };

  const analyzeWebsiteImportFields = async (sessionId: string) => {
    setWebsiteImportBusyAction("analyze");
    setWebsiteImportError(null);
    try {
      const response = await organizerFetch(`/api/organizer/events/${eventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "analyze-fields", sessionId }),
      });
      const data = (await response.json().catch(() => null)) as
        | { workflow?: WebsiteImportReviewWorkflow; message?: string }
        | null;
      if (!response.ok || data?.workflow?.step !== "review") {
        trackWebsiteImportFailed({ eventId, editionYear }, { step: "analyze", httpStatus: response.status });
        setWebsiteImportError(data?.message ?? "Les formats ont été confirmés, mais l’analyse des champs a échoué. Relance l’analyse.");
        return;
      }
      setWebsiteImportWorkflow(data.workflow);
      setWebsiteImportFieldSelections(buildInitialWebsiteImportFieldSelections(data.workflow));
    } catch (caught) {
      console.error("Unable to analyze organizer import fields", caught);
      trackWebsiteImportFailed({ eventId, editionYear }, { step: "analyze", httpStatus: 0 });
      setWebsiteImportError("Les formats ont été confirmés, mais l’analyse des champs a été interrompue.");
    } finally {
      setWebsiteImportBusyAction(null);
    }
  };

  const confirmWebsiteImportFormats = async () => {
    if (websiteImportWorkflow?.step !== "formats") return;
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
      const response = await organizerFetch(`/api/organizer/events/${eventId}/website-import`, {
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
        trackWebsiteImportFailed({ eventId, editionYear }, { step: "confirm", httpStatus: response.status });
        setWebsiteImportError(data?.message ?? "Impossible de confirmer les formats détectés.");
        return;
      }
      setWebsiteImportWorkflow(data.workflow);
      await onDataChanged();
      await analyzeWebsiteImportFields(data.workflow.sessionId);
    } catch (caught) {
      console.error("Unable to confirm organizer import formats", caught);
      trackWebsiteImportFailed({ eventId, editionYear }, { step: "confirm", httpStatus: 0 });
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
      onClose();
      return;
    }
    if (websiteImportBusyAction !== null) return;
    const sessionId = websiteImportWorkflow?.sessionId;
    onClose();
    if (!sessionId) return;
    try {
      await organizerFetch(`/api/organizer/events/${eventId}/website-import`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", sessionId }),
      });
    } catch (caught) {
      console.error("Unable to cancel organizer import session", caught);
    }
  };

  const applyWebsiteImport = async () => {
    if (websiteImportWorkflow?.step !== "review") return;
    if (!(await onBeforeApply())) return;

    setWebsiteImportBusyAction("apply");
    setWebsiteImportError(null);
    try {
      const response = await organizerFetch(`/api/organizer/events/${eventId}/website-import`, {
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
        trackWebsiteImportFailed({ eventId, editionYear }, { step: "apply", httpStatus: response.status });
        setWebsiteImportError(data?.message ?? "Impossible d’intégrer les informations sélectionnées.");
        return;
      }

      trackWebsiteImportApplied(
        { eventId, editionYear },
        { eventUpdated: data.applied.eventUpdated, formatsUpdated: data.applied.formatsUpdated }
      );
      onToast(
        "success",
        `Import appliqué : ${data.applied.formatsUpdated} format(s) enrichi(s), ${data.applied.formatsCompleted} complet(s), ${data.applied.draftsRemaining} brouillon(s) restant(s).`
      );
      onClose();
      await onDataChanged();
    } catch (caught) {
      console.error("Unable to apply organizer website import", caught);
      trackWebsiteImportFailed({ eventId, editionYear }, { step: "apply", httpStatus: 0 });
      setWebsiteImportError("Impossible d’intégrer les informations sélectionnées.");
    } finally {
      setWebsiteImportBusyAction(null);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) void closeWebsiteImportDialog();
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
                existingRaces={existingRaces}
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
  );
}
