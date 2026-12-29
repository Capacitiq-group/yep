"use server";

import { redirect } from "next/navigation";

import { errorState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { isPreviewAccessEnabled } from "@/lib/preview-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { logUserActivity } from "@/server/auth/activity";
import { getOnboardingResumePath } from "@/server/onboarding/service";
import { getSessionUser } from "@/server/auth/session";

/**
 * Preview verification (Stage 07, Part A).
 *
 * In the authorised preview environment the six-digit step is a
 * deliberate simulation: the account was already created and confirmed
 * server-side through the admin client (a genuine Supabase Auth user),
 * and ANY six numeric digits are accepted to keep the familiar flow
 * shape. No email is sent, no code is generated, nothing is stored.
 *
 * Guards, in order — every one of them fails closed:
 *  1. `isPreviewAccessEnabled()` — with the environment variables unset
 *     (production), this action refuses immediately, so a simulated
 *     code can never verify anything outside the preview mode.
 *  2. Supabase configured — a deployment without accounts has nothing
 *     to verify.
 *  3. A verified session — the browser never supplies an identity; the
 *     user id comes from `auth.getUser()`. An unauthenticated caller
 *     cannot flip themselves into the app.
 *
 * An already-verified preview user who logs in again NEVER sees this
 * step: login routes straight to the saved onboarding step / app home.
 */

function asString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function verifyPreviewCodeAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isPreviewAccessEnabled()) {
    return errorState(
      "Preview verification isn't available",
      "This environment requires genuine email verification. Follow the link we emailed you."
    );
  }

  if (!isSupabaseConfigured()) {
    return errorState(
      "Service not configured",
      "This deployment doesn't have authentication configured yet."
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return errorState(
      "Session expired",
      "Sign in again to continue — your account and details are safe."
    );
  }

  const code = asString(formData, "code").trim();
  if (!/^\d{6}$/.test(code)) {
    return errorState("Check the code", "Enter exactly six digits (0–9).", {
      fieldErrors: { code: "Enter exactly six digits (0–9)." },
    });
  }

  // Preview mode accepts any six digits — deliberately, and only here.
  // The account itself is a real, email-confirmed Supabase Auth user;
  // recording the event keeps the account history honest about how
  // verification happened in this environment.
  await logUserActivity(user.id, "email_verified", { via: "preview" });

  // Onboarding-aware continuation — never bypasses the wizard.
  const destination = await getOnboardingResumePath(user.id);
  redirect(destination);
}
