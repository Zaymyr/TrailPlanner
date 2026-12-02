import { trackGoogleAnalyticsEvent } from "../../../../lib/google-analytics";

/*
 * Assisted import funnel (organizer dashboard). Same consent-gated bridge and naming as the other
 * organizer product events: lowercase words with spaces, technical ids and counts only. Never send
 * a URL, a file name, a field value or an error message.
 */

type ImportContext = { eventId: string; editionYear: string };

const base = (context: ImportContext) => ({
  event_category: "organizer_import",
  event_id: context.eventId,
  edition_year: context.editionYear,
});

export type WebsiteImportFailedStep = "discover" | "confirm" | "analyze" | "apply";
export type WebsiteImportExhaustedTrigger = "dialog_opened" | "launch_refused";

export function trackWebsiteImportStarted(context: ImportContext, input: { urlCount: number; documentCount: number }) {
  trackGoogleAnalyticsEvent("organizer import started", {
    ...base(context),
    url_count: input.urlCount,
    document_count: input.documentCount,
  });
}

export function trackWebsiteImportFormatsFound(context: ImportContext, input: { formatCount: number; assisted: boolean }) {
  trackGoogleAnalyticsEvent("organizer import formats found", {
    ...base(context),
    format_count: input.formatCount,
    assisted: input.assisted,
  });
}

/** `httpStatus` is 0 when the request never got an answer (network failure). A user cancel is not a failure. */
export function trackWebsiteImportFailed(context: ImportContext, input: { step: WebsiteImportFailedStep; httpStatus: number }) {
  trackGoogleAnalyticsEvent("organizer import failed", {
    ...base(context),
    step: input.step,
    http_status: input.httpStatus,
  });
}

export function trackWebsiteImportAllowanceExhausted(context: ImportContext, input: { trigger: WebsiteImportExhaustedTrigger; limit: number }) {
  trackGoogleAnalyticsEvent("organizer import allowance exhausted", {
    ...base(context),
    trigger: input.trigger,
    limit: input.limit,
  });
}

export function trackWebsiteImportApplied(context: ImportContext, input: { eventUpdated: boolean; formatsUpdated: number }) {
  trackGoogleAnalyticsEvent("organizer import applied", {
    ...base(context),
    event_updated: input.eventUpdated,
    formats_updated: input.formatsUpdated,
  });
}
