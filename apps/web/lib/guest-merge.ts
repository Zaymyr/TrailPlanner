import type { SupabaseClient } from "@supabase/supabase-js";

export const guestOwnedReferences = [
  ["race_plans", "user_id"],
  ["nutrition_plans", "user_id"],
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
 * accounts answered for the same race, the answer of the real account is kept.
 */
export async function mergeGuestRaceResults(
  adminClient: SupabaseClient,
  sourceUserId: string,
  targetUserId: string
) {
  const { data, error } = await adminClient
    .from("race_results")
    .select("race_id, status, finish_minutes, stop_minutes, planned_minutes, created_at, updated_at")
    .eq("user_id", sourceUserId);
  if (error) throw error;
  if (!data?.length) return;

  const { error: upsertError } = await adminClient.from("race_results").upsert(
    data.map((row) => ({ ...row, user_id: targetUserId })),
    { onConflict: "user_id,race_id", ignoreDuplicates: true }
  );
  if (upsertError) throw upsertError;
}
