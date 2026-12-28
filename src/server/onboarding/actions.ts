"use server";

import { redirect } from "next/navigation";

import { errorState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { resolveCompletionDestination } from "@/lib/validation/onboarding";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  completeOnboarding,
  getOnboardingStatus,
  saveOnboardingStep,
  savePreferredName,
  validateStepAnswers,
} from "@/server/onboarding/service";
import { getSessionUser } from "@/server/auth/session";

/**
 * Onboarding server actions (Stage 05).
 *
 * Security posture (matching the auth actions):
 *  - Identity is re-derived from the verified session on every call —
 *    the browser never supplies a user id.
 *  - Inputs are validated with the shared Zod schemas before any
 *    write; the database check constraints backstop them.
 *  - Failures return FormActionState with honest copy; raw database
 *    errors stay in the server log.
 *  - redirect() calls sit OUTSIDE try/catch so Next.js redirects are
 *    never swallowed.
 */

function asString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function asStringArray(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((entry): entry is string => typeof entry === "string");
}

function asStep(formData: FormData): number {
  const raw = Number.parseInt(asString(formData, "step"), 10);
  return Number.isInteger(raw) ? raw : 1;
}

/**
 * Save one step of the wizard. Validated, persisted, then the user is
 * redirected to the next step — the URL is derived server-side so a
 * stale or tampered form can never skip ahead of the saved pointer
 * (the step pages enforce the same rule on direct navigation).
 */
export async function saveOnboardingStepAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) {
    return errorState(
      "Accounts are not configured yet",
      "Onboarding needs the Supabase configuration to save your progress. Please try again once the deployment is configured."
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return errorState(
      "Session expired",
      "Sign in again to continue where you left off — your saved steps are waiting."
    );
  }

  const step = asStep(formData);

  // Step 2 also writes the optional preferred name onto the existing
  // profile row. It is validated independently; an invalid name fails
  // the save with a field error rather than silently dropping it.
  if (step === 2) {
    const preferredName = asString(formData, "preferredName");
    if (preferredName.trim().length > 0) {
      const nameResult = await savePreferredName(user.id, preferredName);
      if (!nameResult.ok) {
        return errorState("Not saved", nameResult.error, {
          fieldErrors: { preferredName: nameResult.error },
        });
      }
    }
  }

  const validated = validateStepAnswers(step, {
    preferredName: asString(formData, "preferredName"),
    occupationStatus: asString(formData, "occupationStatus"),
    lifeCategories: asStringArray(formData, "lifeCategories"),
    joiningReasons: asStringArray(formData, "joiningReasons"),
    joiningNotes: asString(formData, "joiningNotes"),
    planningFrequency: asString(formData, "planningFrequency"),
    planningStyle: asString(formData, "planningStyle"),
    reminderPreference: asString(formData, "reminderPreference"),
    startingPath: asString(formData, "startingPath"),
  });

  if (!validated.ok) {
    return errorState("Not saved", validated.error);
  }

  const result = await saveOnboardingStep(user.id, step, validated.answers);
  if (!result.ok) {
    return errorState(
      "Progress not saved",
      "We couldn't save this step right now. Nothing was lost — try again in a moment."
    );
  }

  // Advance to the next step. The status read is not needed here: the
  // service already capped the pointer, and the destination page
  // re-verifies the sequence server-side.
  const nextStep = Math.min(step + 1, 7);
  redirect(`/onboarding/step/${nextStep}`);
}

/**
 * Complete onboarding and travel to the destination chosen at the
 * starting-point step (Now Playing, or the Template Library for the
 * template path). The allowlist lives in
 * `resolveCompletionDestination` — this action can never be turned
 * into an open redirect.
 *
 * Completion is idempotent and safe to repeat: the RPC keeps the
 * original completion timestamp.
 */
export async function completeOnboardingAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) {
    return errorState(
      "Accounts are not configured yet",
      "Onboarding needs the Supabase configuration to record completion. Please try again once the deployment is configured."
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return errorState(
      "Session expired",
      "Sign in again to finish onboarding — your progress is saved."
    );
  }

  const result = await completeOnboarding(user.id);
  if (!result.ok) {
    return errorState(
      "Couldn't record completion",
      "Your answers are saved, but we couldn't mark onboarding complete right now. Please try again."
    );
  }

  const status = await getOnboardingStatus(user.id);
  if (!status.completed) {
    // The gate field did not flip (for example a read-after-write race
    // on a lagging replica). Stay honest: report it instead of
    // dropping the user somewhere the gate would bounce them back from.
    return errorState(
      "Couldn't record completion",
      "Your answers are saved, but we couldn't confirm completion right now. Please try again."
    );
  }

  const destination = resolveCompletionDestination(
    asString(formData, "destination")
  );
  redirect(destination);
}
