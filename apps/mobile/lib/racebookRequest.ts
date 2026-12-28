import { isCatalogEventPast } from './catalogVisibility';

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
// Short on purpose: a mailto body is plain text, so the runner and the organizer both read this
// URL. The site redirects it to /organisateurs with the campaign tags (apps/web/next.config.mjs).
const REQUEST_LINK_URL = 'https://pace-yourself.com/livret';

type JsonRecord = Record<string, unknown>;

type RequestableRace = { race_date?: string | null };

export type RacebookRequestEvent = {
  name: string;
  slug?: string | null;
  website_url?: string | null;
  organizer_details?: unknown;
};

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim();
  return EMAIL_PATTERN.test(email) ? email : null;
}

function readHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : null;
}

/**
 * Public contact address of the race, when the event carries one. The
 * registration address is left out: it often belongs to the ticketing service.
 */
export function getOrganizerContactEmail(organizerDetails: unknown): string | null {
  const details = asRecord(organizerDetails);
  return readEmail(details?.contactEmail) ?? readEmail(asRecord(details?.organizerContact)?.email);
}

/** Page where the runner can look for the address: contact page first, then the race site. */
export function getOrganizerContactPage(event: RacebookRequestEvent): string | null {
  const details = asRecord(event.organizer_details);
  return readHttpUrl(asRecord(details?.organizerContact)?.contactPage)
    ?? readHttpUrl(event.website_url)
    ?? readHttpUrl(details?.officialWebsiteUrl);
}

/**
 * The request covers the whole event: it is offered while a format is still to
 * come and none of the upcoming formats has a Livret coureur yet.
 */
export function canRequestRacebook<TRace extends RequestableRace>(
  races: TRace[],
  eventDate: string | null,
  hasRacebook: (race: TRace) => boolean,
  now = new Date(),
): boolean {
  const upcomingRaces = races.filter((race) => !isCatalogEventPast(race.race_date ?? eventDate, now));
  return upcomingRaces.length > 0 && !upcomingRaces.some(hasRacebook);
}

function buildRequestLink(slug: string | null | undefined) {
  return slug ? `${REQUEST_LINK_URL}/${encodeURIComponent(slug)}` : REQUEST_LINK_URL;
}

export function buildRacebookRequestMessage(
  event: RacebookRequestEvent,
  template: { subject: string; body: string },
): { subject: string; body: string } {
  const url = buildRequestLink(event.slug);
  // Replacer functions: a "$" in a race name must not be read as a pattern.
  const fill = (text: string) => text.replace(/\{event\}/g, () => event.name).replace(/\{url\}/g, () => url);
  return { subject: fill(template.subject), body: fill(template.body) };
}

/** Without an address the mail opens with an empty recipient for the runner to fill in. */
export function buildRacebookRequestMailto(email: string | null, message: { subject: string; body: string }): string {
  const subject = encodeURIComponent(message.subject);
  const body = encodeURIComponent(message.body.replace(/\r?\n/g, '\r\n'));
  return `mailto:${email ?? ''}?subject=${subject}&body=${body}`;
}
