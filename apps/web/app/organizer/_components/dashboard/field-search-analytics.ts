import { trackGoogleAnalyticsEvent } from "../../../../lib/google-analytics";
import type { OrganizerModuleId } from "../completion";

/*
 * Dashboard field search ("Rechercher un paramètre"). Same consent-gated bridge and naming as the
 * other organizer product events: lowercase words with spaces, technical keys and counts only.
 * Never send the typed query, a format name or a field value.
 */

export function trackOrganizerFieldSearchSelected(input: { fieldKey: string; module: OrganizerModuleId; editionYear: string }) {
  trackGoogleAnalyticsEvent("organizer field search selected", {
    event_category: "organizer_navigation",
    field_key: input.fieldKey,
    module: input.module,
    edition_year: input.editionYear,
  });
}

/** Sent once per palette opening, when the organizer closes it after a query that matched nothing. */
export function trackOrganizerFieldSearchNoResult(input: { queryLength: number; editionYear: string }) {
  trackGoogleAnalyticsEvent("organizer field search no result", {
    event_category: "organizer_navigation",
    query_length: input.queryLength,
    edition_year: input.editionYear,
  });
}
