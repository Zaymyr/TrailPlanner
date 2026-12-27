import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { withSecurityHeaders } from "../../../../lib/http";
import { jsonError, requireOrganizerAuth, serviceHeaders } from "../../../../lib/organizer";
import { loadOrganizerEventDetail } from "../../../../lib/organizer-event-detail";
import { isAdminUser } from "../../../../lib/supabase";

const eventIdSchema = z.string().uuid();

const raceEventSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  location: z.string().nullable().optional(),
  race_date: z.string().nullable().optional(),
  thumbnail_url: z.string().nullable().optional(),
  is_live: z.boolean().nullable().optional(),
});

const claimRowSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  event_id: z.string().uuid(),
  organization_name: z.string(),
  role_title: z.string(),
  contact_email: z.string(),
  official_site_url: z.string().nullable().optional(),
  message: z.string().nullable().optional(),
  status: z.enum(["pending", "approved", "rejected"]),
  reviewer_notes: z.string().nullable().optional(),
  reviewed_at: z.string().nullable().optional(),
  race_events: raceEventSummarySchema.nullable().optional(),
});

const membershipRowSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  event_id: z.string().uuid(),
  role: z.string(),
  dashboard_onboarding_completed_at: z.string().nullable().default(null),
  race_events: raceEventSummarySchema.nullable().optional(),
});

const editionRequestRowSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  event_id: z.string().uuid(),
  source_year: z.number().int(),
  requested_start_date: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  reviewer_notes: z.string().nullable().optional(),
  race_events: raceEventSummarySchema.nullable().optional(),
});

const publicationRequestRowSchema = z.object({
  id: z.string().uuid(),
  created_at: z.string(),
  event_id: z.string().uuid(),
  race_id: z.string().uuid().nullable().optional(),
  status: z.enum(["pending", "approved", "rejected"]),
  reviewer_notes: z.string().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireOrganizerAuth(request);
  if ("error" in auth) return auth.error;

  const requestedEventIdValue = request.nextUrl.searchParams.get("eventId");
  const requestedEventId = requestedEventIdValue ? eventIdSchema.safeParse(requestedEventIdValue) : null;
  if (requestedEventId && !requestedEventId.success) return jsonError("Invalid event id.", 400);

  const headers = serviceHeaders(auth.serviceConfig, "");
  const isAdmin = isAdminUser(auth.user);
  const [claimsResponse, membershipsResponse, editionRequestsResponse, publicationRequestsResponse, adminEventsResponse] = await Promise.all([
    fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_claims?user_id=eq.${auth.user.id}&select=id,created_at,event_id,organization_name,role_title,contact_email,official_site_url,message,status,reviewer_notes,reviewed_at,race_events(id,name,location,race_date,thumbnail_url,is_live)&order=created_at.desc`, { headers, cache: "no-store" }),
    fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_organizers?user_id=eq.${auth.user.id}&revoked_at=is.null&select=id,created_at,event_id,role,dashboard_onboarding_completed_at,race_events(id,name,location,race_date,thumbnail_url,is_live)&order=created_at.desc`, { headers, cache: "no-store" }),
    fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_edition_requests?user_id=eq.${auth.user.id}&select=id,created_at,event_id,source_year,requested_start_date,status,reviewer_notes,race_events(id,name,location,race_date,thumbnail_url,is_live)&order=created_at.desc`, { headers, cache: "no-store" }),
    fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_publication_requests?user_id=eq.${auth.user.id}&select=id,created_at,event_id,race_id,status,reviewer_notes&order=created_at.desc`, { headers, cache: "no-store" }),
    isAdmin
      ? fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_events?select=id,name,location,race_date,thumbnail_url,is_live&order=name.asc`, { headers, cache: "no-store" })
      : Promise.resolve(null),
  ]);

  if (
    !claimsResponse.ok ||
    !membershipsResponse.ok ||
    !editionRequestsResponse.ok ||
    !publicationRequestsResponse.ok ||
    (adminEventsResponse && !adminEventsResponse.ok)
  ) {
    console.error("Unable to load organizer bootstrap", {
      claims: claimsResponse.ok ? null : await claimsResponse.text(),
      memberships: membershipsResponse.ok ? null : await membershipsResponse.text(),
      editionRequests: editionRequestsResponse.ok ? null : await editionRequestsResponse.text(),
      publicationRequests: publicationRequestsResponse.ok ? null : await publicationRequestsResponse.text(),
      adminEvents: !adminEventsResponse || adminEventsResponse.ok ? null : await adminEventsResponse.text(),
    });
    return jsonError("Unable to load organizer data.", 502);
  }

  const claims = z.array(claimRowSchema).parse(await claimsResponse.json());
  const memberships = z.array(membershipRowSchema).parse(await membershipsResponse.json());
  const editionRequests = z.array(editionRequestRowSchema).parse(await editionRequestsResponse.json());
  const publicationRequests = z.array(publicationRequestRowSchema).parse(await publicationRequestsResponse.json());
  const selectableMemberships = adminEventsResponse
    ? z.array(raceEventSummarySchema).parse(await adminEventsResponse.json()).map((event) => ({
        id: event.id,
        event_id: event.id,
        role: "admin",
        dashboard_onboarding_completed_at: null,
        race_events: event,
      }))
    : memberships;

  const selectedEventId = requestedEventId?.success
    ? requestedEventId.data
    : selectableMemberships[0]?.event_id ?? null;

  if (selectedEventId && !selectableMemberships.some((membership) => membership.event_id === selectedEventId)) {
    return jsonError("Not authorized for this event.", 403);
  }

  let event = null;
  if (selectedEventId) {
    const result = await loadOrganizerEventDetail(auth.serviceConfig, selectedEventId);
    if ("error" in result) return result.error;
    event = result.event;
  }

  return withSecurityHeaders(
    NextResponse.json({ claims, memberships: selectableMemberships, editionRequests, publicationRequests, event })
  );
}
