"use server";

import { revalidatePath } from "next/cache";

import { errorState, successState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import {
  templateFavouriteSchema,
  templateSelectionSchema,
  templateSelectionUpdateSchema,
} from "@/lib/validation/templates";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  addFavourite,
  removeFavourite,
  saveTemplateSelection,
  setTemplateSelectionStatus,
  updateTemplateSelection,
} from "@/server/templates/service";
import { getSessionUser } from "@/server/auth/session";

/**
 * Template Library server actions (Stage 06).
 *
 * Security posture (matching the auth and onboarding actions):
 *  - Identity is re-derived from the verified session on every call —
 *    the browser never supplies a user id.
 *  - Inputs are validated with the shared Zod schemas before any
 *    write; template item membership is checked against the catalogue;
 *    database check constraints backstop everything.
 *  - Failures return honest copy; raw database errors stay in the
 *    server log.
 */

export interface FavouriteActionState {
  ok: boolean;
  favourite?: boolean;
  error?: string;
}

/**
 * Toggle a template favourite. The template id is validated against
 * the catalogue; ownership comes from the session, never the client.
 * Idempotent on both paths (upsert / delete).
 */
export async function toggleFavouriteAction(
  templateId: string,
  shouldFavourite: boolean
): Promise<FavouriteActionState> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "Accounts aren't configured on this deployment yet, so favourites can't be saved.",
    };
  }

  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      error: "Your session expired — sign in again and try that once more.",
    };
  }

  const parsed = templateFavouriteSchema.safeParse({ templateId });
  if (!parsed.success) {
    return { ok: false, error: "That template doesn't exist." };
  }

  const result = shouldFavourite
    ? await addFavourite(user.id, parsed.data.templateId)
    : await removeFavourite(user.id, parsed.data.templateId);

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  return { ok: true, favourite: shouldFavourite };
}

function asString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function asStringArray(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((entry): entry is string => typeof entry === "string");
}

/**
 * Save a personalised copy of a template. Nothing in this action can
 * touch the shared template definition — the write targets the user's
 * own selections row only. On success the caller shows the honest
 * "saved, plan builder arrives next" confirmation.
 */
export async function saveTemplateSelectionAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) {
    return errorState(
      "Accounts are not configured yet",
      "Saving a personalised template needs the account backend. Please try again once the deployment is configured."
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return errorState(
      "Session expired",
      "Sign in again to save this template — your choices are kept in the form."
    );
  }

  const parsed = templateSelectionSchema.safeParse({
    templateId: asString(formData, "templateId"),
    planName: asString(formData, "planName"),
    desiredOutcome: asString(formData, "desiredOutcome"),
    planningFrequency: asString(formData, "planningFrequency") || undefined,
    targetDate: asString(formData, "targetDate"),
    milestones: asStringArray(formData, "milestones"),
    activities: asStringArray(formData, "activities"),
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return errorState(
      "Not saved",
      first?.message ?? "Something in the form didn't look right — check it and try again."
    );
  }

  const result = await saveTemplateSelection(user.id, parsed.data);
  if (!result.ok) {
    return errorState("Not saved", result.error);
  }

  // The id is included so the UI can offer the honest next step: turn
  // this saved selection into a real Season (Stage 07).
  return successState(
    "Saved",
    `"${result.data.planName}" is saved to your account. Start it as a Season whenever you're ready.`,
    { selectionId: result.data.id }
  );
}

/** Result payload for the small, non-form selection controls. */
export interface SelectionStatusActionState {
  ok: boolean;
  error?: string;
}

/**
 * Edit an existing personalised copy. The copy stays bound to its
 * original template (the template id never travels through the form);
 * the service re-validates every milestone/activity id against that
 * original and refuses to touch copies that already became a Season.
 */
export async function updateTemplateSelectionAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) {
    return errorState(
      "Accounts are not configured yet",
      "Editing a personalised template needs the account backend. Please try again once the deployment is configured."
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return errorState(
      "Session expired",
      "Sign in again to edit this copy — your choices are kept in the form."
    );
  }

  const selectionId = asString(formData, "selectionId");
  const parsed = templateSelectionUpdateSchema.safeParse({
    planName: asString(formData, "planName"),
    desiredOutcome: asString(formData, "desiredOutcome"),
    planningFrequency: asString(formData, "planningFrequency") || undefined,
    targetDate: asString(formData, "targetDate"),
    milestones: asStringArray(formData, "milestones"),
    activities: asStringArray(formData, "activities"),
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return errorState(
      "Not saved",
      first?.message ?? "Something in the form didn't look right — check it and try again."
    );
  }

  if (!selectionId) {
    return errorState("Not saved", "We couldn't tell which copy this is. Go back and try again.");
  }

  const result = await updateTemplateSelection(user.id, selectionId, parsed.data);
  if (!result.ok) {
    return errorState("Not saved", result.error);
  }

  revalidatePath("/app/templates");
  revalidatePath("/app/myself");

  return successState(
    "Changes saved",
    `"${result.data.planName}" is updated — the original template is untouched, as always.`,
    { selectionId: result.data.id }
  );
}

/**
 * Dismiss (or restore) a personalised copy. Converted copies are
 * refused by the service — their lifecycle belongs to the Season
 * engine, and the duplicate-prevention indexes rely on that.
 */
export async function setTemplateSelectionStatusAction(
  selectionId: string,
  next: "dismissed" | "selected"
): Promise<SelectionStatusActionState> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "Accounts aren't configured on this deployment yet, so copies can't be updated.",
    };
  }

  const user = await getSessionUser();
  if (!user) {
    return { ok: false, error: "Your session expired — sign in again and try that once more." };
  }

  const result = await setTemplateSelectionStatus(user.id, selectionId, next);
  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidatePath("/app/templates");
  revalidatePath("/app/myself");
  return { ok: true };
}
