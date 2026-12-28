import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import {
  jsonError,
  optionalTextOrNull,
  optionalUrlOrNull,
  requireEventOrganizer,
  requireOrganizerAuth,
  serviceHeaders,
  uuidParamSchema,
} from "../../../../../lib/organizer";
import { withSecurityHeaders } from "../../../../../lib/http";
import { isAdminUser } from "../../../../../lib/supabase";
import {
  organizerEventDetailsSchema,
  parseOrganizerEventDetails,
} from "../../../../../lib/organizer-dashboard-details";
import { eventDetailSchema, eventEditionSchema, loadOrganizerEventDetail } from "../../../../../lib/organizer-event-detail";
import { isOrganizerEditionModuleSelected } from "../../../../../lib/organizer-module-settings";
import { hasPublicCatalogChanged, readPublicCatalogState } from "../../../../../lib/public-catalog-state";
import { invalidateRacebookCache } from "../../../../../lib/racebook-cache";

const updateEventSchema = z.object({
  selectedEditionYear: z.string().regex(/^\d{4}$/).optional(),
  editionStartDate: z.string().date().optional(),
  editionEndDate: z.string().date().optional(),
  name: z.string().trim().min(1).optional(),
  location: optionalTextOrNull,
  raceDate: optionalTextOrNull,
  thumbnailUrl: optionalUrlOrNull,
  organizerDetails: organizerEventDetailsSchema.optional(),
});

const eventDeleteReadSchema = z.object({
  id: z.string().uuid(),
  thumbnail_url: z.string().nullable().optional(),
  race_event_editions: z.array(z.object({ id: z.string().uuid() })).nullable().optional(),
  races: z.array(z.object({
    id: z.string().uuid(),
    gpx_storage_path: z.string().nullable().optional(),
    thumbnail_url: z.string().nullable().optional(),
  })).nullable().optional(),
});

const ownerMembershipSchema = z.object({ id: z.string().uuid(), role: z.string() });

const getPublicRaceImageStoragePath = (supabaseUrl: string, publicUrl: string | null | undefined) => {
  if (!publicUrl) return null;
  const publicPrefix = `${supabaseUrl}/storage/v1/object/public/race-images/`;
  return publicUrl.startsWith(publicPrefix) ? publicUrl.slice(publicPrefix.length) : null;
};

const deleteStorageObject = async (
  serviceConfig: Parameters<typeof serviceHeaders>[0],
  bucket: string,
  storagePath: string
) => {
  await fetch(`${serviceConfig.supabaseUrl}/storage/v1/object/${bucket}/${storagePath}`, {
    method: "DELETE",
    headers: serviceHeaders(serviceConfig, ""),
    cache: "no-store",
  }).catch(() => null);
};

export async function GET(request: NextRequest, context: { params: { id?: string } }) {
  const auth = await requireOrganizerAuth(request);
  if ("error" in auth) return auth.error;

  const parsedParams = uuidParamSchema.safeParse(context.params);
  if (!parsedParams.success) return jsonError("Invalid event id.", 400);

  const organizer = await requireEventOrganizer(auth.serviceConfig, auth.user, parsedParams.data.id);
  if (organizer !== true) return organizer.error;

  const result = await loadOrganizerEventDetail(auth.serviceConfig, parsedParams.data.id);
  if ("error" in result) return result.error;
  return withSecurityHeaders(NextResponse.json({ event: result.event }));
}

export async function PATCH(request: NextRequest, context: { params: { id?: string } }) {
  const auth = await requireOrganizerAuth(request);
  if ("error" in auth) return auth.error;

  const parsedParams = uuidParamSchema.safeParse(context.params);
  if (!parsedParams.success) return jsonError("Invalid event id.", 400);

  const organizer = await requireEventOrganizer(auth.serviceConfig, auth.user, parsedParams.data.id);
  if (organizer !== true) return organizer.error;

  const parsedBody = updateEventSchema.safeParse(await request.json().catch(() => null));
  if (!parsedBody.success) return jsonError("Invalid event fields.", 400);

  const updatesEdition = parsedBody.data.editionStartDate !== undefined || parsedBody.data.editionEndDate !== undefined;
  if (updatesEdition && (!parsedBody.data.selectedEditionYear || !parsedBody.data.editionStartDate || !parsedBody.data.editionEndDate)) {
    return jsonError("Edition year, start date and end date are required together.", 400);
  }
  if (
    updatesEdition &&
    (parsedBody.data.editionEndDate! < parsedBody.data.editionStartDate! ||
      parsedBody.data.editionStartDate!.slice(0, 4) !== parsedBody.data.selectedEditionYear)
  ) {
    return jsonError("Invalid edition date range.", 400);
  }

  let editionId: string | null = null;
  if (updatesEdition) {
    const editionReadResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_editions?event_id=eq.${parsedParams.data.id}&edition_year=eq.${parsedBody.data.selectedEditionYear}&select=id&limit=1`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!editionReadResponse.ok) return jsonError("Unable to inspect event edition.", 502);
    editionId = z.array(z.object({ id: z.string().uuid() })).parse(await editionReadResponse.json())[0]?.id ?? null;
    if (!editionId) return jsonError("Event edition not found.", 404);

    const editionRacesResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/races?edition_id=eq.${editionId}&select=race_date`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!editionRacesResponse.ok) return jsonError("Unable to inspect edition formats.", 502);
    const editionRaces = z.array(z.object({ race_date: z.string().nullable().optional() })).parse(await editionRacesResponse.json());
    if (editionRaces.some((race) => race.race_date && (race.race_date < parsedBody.data.editionStartDate! || race.race_date > parsedBody.data.editionEndDate!))) {
      return jsonError("La plage de l'édition doit contenir les dates de tous ses formats.", 409);
    }
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsedBody.data.name !== undefined) updatePayload.name = parsedBody.data.name;
  if (parsedBody.data.location !== undefined) updatePayload.location = parsedBody.data.location;
  if (parsedBody.data.raceDate !== undefined) updatePayload.race_date = parsedBody.data.raceDate;
  if (parsedBody.data.thumbnailUrl !== undefined) updatePayload.thumbnail_url = parsedBody.data.thumbnailUrl;
  if (parsedBody.data.organizerDetails !== undefined) {
    const [currentDetailsResponse, moduleEditionResponse] = await Promise.all([
      fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_events?id=eq.${parsedParams.data.id}&select=organizer_details&limit=1`, { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }),
      fetch(`${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_editions?event_id=eq.${parsedParams.data.id}&${parsedBody.data.selectedEditionYear ? `edition_year=eq.${parsedBody.data.selectedEditionYear}` : "is_current=eq.true"}&select=id&limit=1`, { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }),
    ]);
    if (!currentDetailsResponse.ok || !moduleEditionResponse.ok) return jsonError("Unable to preserve protected organizer details.", 502);
    const currentDetails = parseOrganizerEventDetails(z.array(z.object({ organizer_details: z.unknown().nullable().optional() })).parse(await currentDetailsResponse.json())[0]?.organizer_details);
    const moduleEditionId = z.array(z.object({ id: z.string().uuid() })).parse(await moduleEditionResponse.json())[0]?.id;
    const incoming = parsedBody.data.organizerDetails;
    if (!moduleEditionId) updatePayload.organizer_details = currentDetails;
    else {
      const [equipment, bibPickup, access, services] = await Promise.all([
        isOrganizerEditionModuleSelected(auth.serviceConfig, moduleEditionId, "equipment"),
        isOrganizerEditionModuleSelected(auth.serviceConfig, moduleEditionId, "bib_pickup"),
        isOrganizerEditionModuleSelected(auth.serviceConfig, moduleEditionId, "access"),
        isOrganizerEditionModuleSelected(auth.serviceConfig, moduleEditionId, "services"),
      ]);
      updatePayload.organizer_details = {
        ...incoming,
        mandatoryEquipment: equipment ? incoming.mandatoryEquipment : currentDetails.mandatoryEquipment,
        bibPickup: bibPickup ? incoming.bibPickup : currentDetails.bibPickup,
        access: access ? incoming.access : currentDetails.access,
        services: services ? incoming.services : currentDetails.services,
      };
    }
  }

  if (Object.keys(updatePayload).length === 0 && !updatesEdition) return jsonError("No fields to update.", 400);

  const catalogBefore = await readPublicCatalogState(auth.serviceConfig, parsedParams.data.id);
  const response = Object.keys(updatePayload).length > 0
    ? await fetch(
        `${auth.serviceConfig.supabaseUrl}/rest/v1/race_events?id=eq.${parsedParams.data.id}`,
        {
          method: "PATCH",
          headers: {
            ...serviceHeaders(auth.serviceConfig),
            Prefer: "return=representation",
          },
          body: JSON.stringify(updatePayload),
          cache: "no-store",
        }
      )
    : new Response("[]", { status: 200, headers: { "content-type": "application/json" } });

  if (!response.ok) {
    console.error("Unable to update organizer event", await response.text());
    return jsonError("Unable to update event.", 502);
  }

  let edition: z.infer<typeof eventEditionSchema> | null = null;
  if (updatesEdition) {
    const editionResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_editions?id=eq.${editionId}`,
      {
        method: "PATCH",
        headers: {
          ...serviceHeaders(auth.serviceConfig),
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          start_date: parsedBody.data.editionStartDate,
          end_date: parsedBody.data.editionEndDate,
        }),
        cache: "no-store",
      }
    );
    if (!editionResponse.ok) {
      console.error("Unable to update organizer event edition", await editionResponse.text());
      return jsonError("Unable to update event edition.", 502);
    }
    edition = z.array(eventEditionSchema).parse(await editionResponse.json())[0] ?? null;
    if (!edition) return jsonError("Event edition not found.", 404);
  }

  const event = z.array(eventDetailSchema.omit({ races: true })).parse(await response.json())[0] ?? null;
  await invalidateRacebookCache(
    { editionId, eventId: parsedParams.data.id },
    { catalog: await hasPublicCatalogChanged(auth.serviceConfig, parsedParams.data.id, catalogBefore) },
  );
  return withSecurityHeaders(
    NextResponse.json({
      edition,
      event: event
        ? {
            ...event,
            organizerDetails: parseOrganizerEventDetails(event.organizer_details),
          }
        : null,
    })
  );
}

export async function DELETE(request: NextRequest, context: { params: { id?: string } }) {
  const auth = await requireOrganizerAuth(request);
  if ("error" in auth) return auth.error;

  const parsedParams = uuidParamSchema.safeParse(context.params);
  if (!parsedParams.success) return jsonError("Invalid event id.", 400);

  const organizer = await requireEventOrganizer(auth.serviceConfig, auth.user, parsedParams.data.id);
  if (organizer !== true) return organizer.error;

  if (!isAdminUser(auth.user)) {
    const membershipResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_organizers?event_id=eq.${parsedParams.data.id}&user_id=eq.${auth.user.id}&revoked_at=is.null&select=id,role&limit=1`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!membershipResponse.ok) return jsonError("Unable to verify event ownership.", 502);
    const membership = z.array(ownerMembershipSchema).parse(await membershipResponse.json())[0] ?? null;
    if (membership?.role !== "owner") return jsonError("Only the event owner can delete this course.", 403);
  }

  const eventReadResponse = await fetch(
    `${auth.serviceConfig.supabaseUrl}/rest/v1/race_events?id=eq.${parsedParams.data.id}&select=id,thumbnail_url,race_event_editions(id),races(id,gpx_storage_path,thumbnail_url)&limit=1`,
    { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
  );
  if (!eventReadResponse.ok) return jsonError("Unable to load event before delete.", 502);
  const eventRow = z.array(eventDeleteReadSchema).parse(await eventReadResponse.json())[0] ?? null;
  if (!eventRow) return jsonError("Event not found.", 404);

  const editionIds = (eventRow.race_event_editions ?? []).map((edition) => edition.id);
  let sponsorLogos: string[] = [];
  let brandingLogos: string[] = [];
  let invoicePaths: string[] = [];
  if (editionIds.length > 0) {
    const sponsorsResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_edition_sponsors?edition_id=in.(${editionIds.join(",")})&select=logo_url`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!sponsorsResponse.ok) return jsonError("Unable to load event sponsors before delete.", 502);
    sponsorLogos = z.array(z.object({ logo_url: z.string().url() })).parse(await sponsorsResponse.json()).map((row) => row.logo_url);
    const brandingResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/race_event_edition_branding?edition_id=in.(${editionIds.join(",")})&select=draft_logo_url,published_logo_url`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!brandingResponse.ok) return jsonError("Unable to load event branding before delete.", 502);
    brandingLogos = z.array(z.object({
      draft_logo_url: z.string().url().nullable(),
      published_logo_url: z.string().url().nullable(),
    })).parse(await brandingResponse.json()).flatMap((row) => [row.draft_logo_url, row.published_logo_url].filter((url): url is string => Boolean(url)));
    const invoicesResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/organizer_edition_payments?edition_id=in.(${editionIds.join(",")})&invoice_storage_path=not.is.null&select=invoice_storage_path`,
      { headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!invoicesResponse.ok) return jsonError("Unable to load event invoices before delete.", 502);
    invoicePaths = z.array(z.object({ invoice_storage_path: z.string() })).parse(await invoicesResponse.json()).map((row) => row.invoice_storage_path);
  }

  if ((eventRow.races?.length ?? 0) > 0) {
    const racesDeleteResponse = await fetch(
      `${auth.serviceConfig.supabaseUrl}/rest/v1/races?event_id=eq.${parsedParams.data.id}`,
      { method: "DELETE", headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
    );
    if (!racesDeleteResponse.ok) return jsonError("Unable to delete event formats.", 502);
  }

  const deleteResponse = await fetch(
    `${auth.serviceConfig.supabaseUrl}/rest/v1/race_events?id=eq.${parsedParams.data.id}`,
    { method: "DELETE", headers: serviceHeaders(auth.serviceConfig, ""), cache: "no-store" }
  );

  if (!deleteResponse.ok) {
    console.error("Unable to delete organizer event", await deleteResponse.text());
    return jsonError("Unable to delete event.", 502);
  }

  const storageDeletes: Array<Promise<void>> = [];
  for (const race of eventRow.races ?? []) {
    if (race.gpx_storage_path) storageDeletes.push(deleteStorageObject(auth.serviceConfig, "race-gpx", race.gpx_storage_path));
    const raceImagePath = getPublicRaceImageStoragePath(auth.serviceConfig.supabaseUrl, race.thumbnail_url);
    if (raceImagePath) storageDeletes.push(deleteStorageObject(auth.serviceConfig, "race-images", raceImagePath));
  }
  const eventImagePath = getPublicRaceImageStoragePath(auth.serviceConfig.supabaseUrl, eventRow.thumbnail_url);
  if (eventImagePath) storageDeletes.push(deleteStorageObject(auth.serviceConfig, "race-images", eventImagePath));
  for (const sponsorLogo of sponsorLogos) {
    const sponsorImagePath = getPublicRaceImageStoragePath(auth.serviceConfig.supabaseUrl, sponsorLogo);
    if (sponsorImagePath) storageDeletes.push(deleteStorageObject(auth.serviceConfig, "race-images", sponsorImagePath));
  }
  for (const brandingLogo of new Set(brandingLogos)) {
    const brandingImagePath = getPublicRaceImageStoragePath(auth.serviceConfig.supabaseUrl, brandingLogo);
    if (brandingImagePath) storageDeletes.push(deleteStorageObject(auth.serviceConfig, "race-images", brandingImagePath));
  }
  for (const invoicePath of invoicePaths) storageDeletes.push(deleteStorageObject(auth.serviceConfig, "organizer-invoices", invoicePath));
  await Promise.all(storageDeletes);

  await invalidateRacebookCache({ eventId: parsedParams.data.id });
  return withSecurityHeaders(NextResponse.json({ deleted: true, eventId: parsedParams.data.id }));
}
