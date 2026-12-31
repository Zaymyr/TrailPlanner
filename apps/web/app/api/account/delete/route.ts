import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { withSecurityHeaders } from "../../../../lib/http";
import {
  extractBearerToken,
  fetchSupabaseUser,
  getSupabaseAnonConfig,
  getSupabaseServiceConfig,
  type SupabaseServiceConfig,
} from "../../../../lib/supabase";

type AdminClient = SupabaseClient;

type OwnedPlanRow = {
  plan_gpx_path: string | null;
};

type OwnedRaceRow = {
  id: string;
  gpx_storage_path: string | null;
  is_live: boolean | null;
  racebook_is_live: boolean | null;
  event_id: string | null;
};

const createAdminClient = () => {
  const supabaseService = getSupabaseServiceConfig();

  if (!supabaseService) {
    return null;
  }

  return createClient(supabaseService.supabaseUrl, supabaseService.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
};

const deleteOwnedRows = async (adminClient: AdminClient, table: string, column: string, userId: string) => {
  const { error } = await adminClient.from(table).delete().eq(column, userId);

  if (error) {
    throw error;
  }
};

/**
 * A race outlives its creator when it belongs to the catalog (live, live RaceBook, or attached to an
 * event) or when someone else planned it. Only the user's own private races are deleted.
 */
const findDeletableRaces = async (adminClient: AdminClient, races: OwnedRaceRow[], userId: string) => {
  const deletable: OwnedRaceRow[] = [];

  for (const race of races) {
    if (race.is_live || race.racebook_is_live || race.event_id) continue;

    const { data, error } = await adminClient
      .from("race_plans")
      .select("id")
      .eq("race_id", race.id)
      .neq("user_id", userId)
      .limit(1);

    if (error) throw error;
    if ((data ?? []).length === 0) deletable.push(race);
  }

  return deletable;
};

/** Several races can point to the same GPX object: keep the file while a surviving race uses it. */
const findUnsharedGpxPaths = async (adminClient: AdminClient, races: OwnedRaceRow[]) => {
  const deletedIds = new Set(races.map((race) => race.id));
  const paths = [...new Set(races.map((race) => race.gpx_storage_path).filter((path): path is string => Boolean(path)))];
  if (paths.length === 0) return [];

  const { data, error } = await adminClient
    .from("races")
    .select("id, gpx_storage_path")
    .in("gpx_storage_path", paths);

  if (error) throw error;

  const usedElsewhere = new Set(
    ((data as Array<Pick<OwnedRaceRow, "id" | "gpx_storage_path">> | null) ?? [])
      .filter((race) => !deletedIds.has(race.id))
      .map((race) => race.gpx_storage_path)
  );

  return paths.filter((path) => !usedElsewhere.has(path));
};

const deleteStorageObject = async (
  supabaseService: SupabaseServiceConfig,
  bucket: string,
  storagePath: string
) => {
  const normalizedPath = storagePath.trim();
  if (!normalizedPath) return;

  await fetch(`${supabaseService.supabaseUrl}/storage/v1/object/${bucket}/${normalizedPath}`, {
    method: "DELETE",
    headers: {
      apikey: supabaseService.supabaseServiceRoleKey,
      Authorization: `Bearer ${supabaseService.supabaseServiceRoleKey}`,
    },
    cache: "no-store",
  }).catch(() => null);
};

const deleteStorageObjects = async (
  supabaseService: SupabaseServiceConfig,
  bucket: string,
  storagePaths: Array<string | null | undefined>
) => {
  const uniquePaths = [...new Set(storagePaths.map((value) => value?.trim() ?? "").filter(Boolean))];

  for (const storagePath of uniquePaths) {
    await deleteStorageObject(supabaseService, bucket, storagePath);
  }
};

export async function DELETE(request: NextRequest) {
  const supabaseAnon = getSupabaseAnonConfig();
  const supabaseService = getSupabaseServiceConfig();

  if (!supabaseAnon || !supabaseService) {
    return withSecurityHeaders(
      NextResponse.json({ message: "Supabase configuration is missing." }, { status: 500 })
    );
  }

  const token = extractBearerToken(request.headers.get("authorization"));

  if (!token) {
    return withSecurityHeaders(NextResponse.json({ message: "Missing access token." }, { status: 401 }));
  }

  const user = await fetchSupabaseUser(token, supabaseAnon);

  if (!user?.id) {
    return withSecurityHeaders(NextResponse.json({ message: "Invalid session." }, { status: 401 }));
  }

  const adminClient = createAdminClient();

  if (!adminClient) {
    return withSecurityHeaders(
      NextResponse.json({ message: "Supabase configuration is missing." }, { status: 500 })
    );
  }

  try {
    const ownedPlansResponse = await adminClient
      .from("race_plans")
      .select("plan_gpx_path")
      .eq("user_id", user.id);

    if (ownedPlansResponse.error) {
      throw ownedPlansResponse.error;
    }

    const ownedRacesResponse = await adminClient
      .from("races")
      .select("id, gpx_storage_path, is_live, racebook_is_live, event_id")
      .eq("created_by", user.id);

    if (ownedRacesResponse.error) {
      throw ownedRacesResponse.error;
    }

    // Everything is resolved before the first write, so a failed lookup leaves the account untouched.
    const deletableRaces = await findDeletableRaces(
      adminClient,
      (ownedRacesResponse.data as OwnedRaceRow[] | null) ?? [],
      user.id
    );
    const deletableRaceIds = deletableRaces.map((race) => race.id);
    const deletableGpxPaths = await findUnsharedGpxPaths(adminClient, deletableRaces);

    // Files go first: their paths are only known through the rows, which a retry must still find.
    await deleteStorageObjects(
      supabaseService,
      "plan-gpx",
      ((ownedPlansResponse.data as OwnedPlanRow[] | null) ?? []).map((plan) => plan.plan_gpx_path)
    );
    await deleteStorageObjects(supabaseService, "race-gpx", deletableGpxPaths);

    await deleteOwnedRows(adminClient, "race_plans", "user_id", user.id);

    if (deletableRaceIds.length > 0) {
      const { error } = await adminClient
        .from("races")
        .delete()
        .eq("created_by", user.id)
        .in("id", deletableRaceIds);

      if (error) throw error;
    }

    // races.created_by has no ON DELETE action: a remaining reference would block the Auth deletion.
    const { error: detachRacesError } = await adminClient
      .from("races")
      .update({ created_by: null })
      .eq("created_by", user.id);

    if (detachRacesError) throw detachRacesError;

    // Live products are shared (favorites, aid stations) and archived ones may still be a favorite of
    // another runner: they stay, without their creator.
    for (const sharedState of ["is_live", "is_archived"]) {
      const { error: detachProductsError } = await adminClient
        .from("products")
        .update({ created_by: null })
        .eq("created_by", user.id)
        .eq(sharedState, true);

      if (detachProductsError) throw detachProductsError;
    }

    await deleteOwnedRows(adminClient, "products", "created_by", user.id);
    // race_requests.user_id has no foreign key, so the Auth deletion does not cascade to it.
    await deleteOwnedRows(adminClient, "race_requests", "user_id", user.id);
    await deleteOwnedRows(adminClient, "user_profiles", "user_id", user.id);

    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);

    if (deleteUserError) {
      console.error("Unable to delete Supabase user", deleteUserError);
      return withSecurityHeaders(NextResponse.json({ message: "Unable to delete account." }, { status: 502 }));
    }

    return withSecurityHeaders(NextResponse.json({ success: true }));
  } catch (error) {
    console.error("Unexpected error while deleting account", error);
    return withSecurityHeaders(NextResponse.json({ message: "Unable to delete account." }, { status: 500 }));
  }
}
