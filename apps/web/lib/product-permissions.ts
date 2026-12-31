import { isAdminUser, type SupabaseUser } from "./supabase";

/** Official products belong to the catalogue: only admins change them, whoever created the row. */
export const canMutateProduct = (
  user: SupabaseUser,
  product: { created_by?: string | null; is_official?: boolean | null }
): boolean => {
  if (isAdminUser(user)) return true;
  return product.is_official !== true && product.created_by === user.id;
};
