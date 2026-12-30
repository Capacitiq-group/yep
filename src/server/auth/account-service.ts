import "server-only";

import { err, ok, type Result } from "@/types";
import { ACCOUNT_DELETE_CONFIRMATION } from "@/lib/account-constants";
import {
  createAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { removeAvatarObject } from "@/server/auth/avatar-service";
import { getProfile } from "@/server/auth/profile-service";

/**
 * Account management services (Workstream 3).
 *
 * Deletion is real, not cosmetic: auth.users is the root of every
 * Yep table (user_profiles → everything else, all ON DELETE CASCADE),
 * so removing the auth user removes the profile, preferences,
 * favourites, personalised template copies, Seasons and history in one
 * database-level cascade. The only orphanable data is private storage
 * objects, which are removed first through the user's own RLS-scoped
 * session.
 *
 * The service-role client is used for exactly one call — deleting the
 * authenticated user's own account — and never for reading data.
 */

export type DeleteAccountResult = Result<{ deleted: true }, string>;

export async function deleteOwnAccount(
  userId: string,
  confirmation: string
): Promise<DeleteAccountResult> {
  if (confirmation.trim().toLowerCase() !== ACCOUNT_DELETE_CONFIRMATION) {
    return err(
      "Type the exact phrase to confirm — this step cannot be undone."
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return err(
      "Account deletion isn't available on this deployment because the account backend isn't fully configured. Nothing was deleted."
    );
  }

  // Private storage objects are not covered by the auth cascade —
  // remove the avatar (if any) through the user's own session first.
  const profile = await getProfile(userId);
  if (profile?.avatar_url) {
    await removeAvatarObject(userId, profile.avatar_url);
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return err(
      "Account deletion isn't available right now. Nothing was deleted — please try again later."
    );
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error(`[account] deleteUser failed for ${userId}: ${error.message}`);
    return err(
      "We couldn't complete the deletion just now. Nothing was deleted — please try again later."
    );
  }

  return ok({ deleted: true });
}
