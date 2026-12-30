"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { errorState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { deleteOwnAccount } from "@/server/auth/account-service";
import { getSessionUser } from "@/server/auth/session";

/**
 * Account management server actions. Deletion re-derives the user from
 * the verified session, requires the typed confirmation phrase, and
 * performs the real cascade removal before signing the session out.
 */
export async function deleteAccountAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const user = await getSessionUser();
  if (!user) {
    return errorState("Session expired", "Sign in again to manage your account.");
  }

  const confirmation = formData.get("confirmation");
  if (typeof confirmation !== "string") {
    return errorState("Not confirmed", "Type the exact phrase to confirm.");
  }

  const result = await deleteOwnAccount(user.id, confirmation);
  if (!result.ok) {
    return errorState("Account not deleted", result.error);
  }

  // The auth user is gone; clear the local session cookies and leave
  // the product. Any sign-out error is moot at this point — the account
  // no longer exists, so the session cannot authenticate anything.
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignored deliberately — see above.
  }

  redirect("/");
}
