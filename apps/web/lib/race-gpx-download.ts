import { parseOrganizerRaceDetails } from "./organizer-dashboard-details";

/** Public URL of the organizer-allowed GPX download of a race (`GET /api/race-catalog/[id]/gpx/download`). */
export const publicRaceGpxDownloadPath = (raceId: string) => `/api/race-catalog/${encodeURIComponent(raceId)}/gpx/download`;

/** True when the organizer allowed the public GPX download (`organizer_details.gpxDisplay.allowDownload`, off by default). */
export const isRaceGpxDownloadAllowed = (organizerDetails: unknown) =>
  parseOrganizerRaceDetails(organizerDetails).gpxDisplay.allowDownload === true;

/** File name of the downloaded GPX, from the race slug (ASCII letters, digits and dashes only). */
export const raceGpxDownloadFileName = (slug: string | null | undefined) => {
  const base = (slug ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "parcours"}.gpx`;
};
