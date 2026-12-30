import type { SupabaseClient } from "@supabase/supabase-js";

export const guestOwnedReferences = [
  ["race_plans", "user_id"],
  ["races", "created_by"],
  ["products", "created_by"],
  ["race_requests", "user_id"],
  ["user_notifications", "user_id"],
  ["traces", "owner_id"],
] as const;

export async function moveGuestOwnedReferences(
  adminClient: SupabaseClient,
  sourceUserId: string,
  targetUserId: string
) {
  for (const [table, column] of guestOwnedReferences) {
    const { error } = await adminClient.from(table).update({ [column]: targetUserId }).eq(column, sourceUserId);
    if (error) throw error;
  }
}

/**
 * Race results are unique per runner and race, so they cannot be moved with a plain owner update: when both
 * accounts answered for the same race, the answer of the real account is kept. Results whose race was deleted
 * have no `race_id` left to conflict on: their rows change owner, snapshot included.
 */
export async function mergeGuestRaceResults(
  adminClient: SupabaseClient,
  sourceUserId: string,
  targetUserId: string
) {
  const { error: detachedError } = await adminClient
    .from("race_results")
    .update({ user_id: targetUserId })
    .eq("user_id", sourceUserId)
    .is("race_id", null);
  if (detachedError) throw detachedError;

  const { data, error } = await adminClient
    .from("race_results")
    .select("race_id, status, finish_minutes, stop_minutes, planned_minutes, created_at, updated_at")
    .eq("user_id", sourceUserId)
    .not("race_id", "is", null);
  if (error) throw error;
  if (!data?.length) return;

  const { error: upsertError } = await adminClient.from("race_results").upsert(
    data.map((row) => ({ ...row, user_id: targetUserId })),
    { onConflict: "user_id,race_id", ignoreDuplicates: true }
  );
  if (upsertError) throw upsertError;
}

/**
 * Planned races are unique per runner and race. A race planned on both accounts keeps the row of the real
 * account; the rest of the guest season changes owner. Runs after `race_requests`, which rows may point to.
 */
export async function mergeGuestSeasonRaces(
  adminClient: SupabaseClient,
  sourceUserId: string,
  targetUserId: string
) {
  const { data: kept, error: keptError } = await adminClient
    .from("user_season_races")
    .select("race_id")
    .eq("user_id", targetUserId)
    .not("race_id", "is", null);
  if (keptError) throw keptError;

  const keptRaceIds = (kept ?? []).map((row) => row.race_id as string);
  if (keptRaceIds.length > 0) {
    const { error: duplicateError } = await adminClient
      .from("user_season_races")
      .delete()
      .eq("user_id", sourceUserId)
      .in("race_id", keptRaceIds);
    if (duplicateError) throw duplicateError;
  }

  const { error } = await adminClient
    .from("user_season_races")
    .update({ user_id: targetUserId })
    .eq("user_id", sourceUserId);
  if (error) throw error;
}
