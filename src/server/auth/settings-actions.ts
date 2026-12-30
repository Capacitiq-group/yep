"use server";

import { revalidatePath } from "next/cache";

import { errorState, notConfiguredState, successState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  updateExperiencePreferences,
  updateNotificationPreferences,
  updateProfile,
  updateThemePreference,
} from "@/server/auth/profile-service";
import { getSessionUser } from "@/server/auth/session";

/**
 * Profile & preferences server actions. Every mutation re-derives the
 * user from the verified session — the browser only ever sends field
 * values, never identities. RLS plus column-level grants backstop all
 * writes.
 */

function asString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Myself owns the settings experience — keep every cache honest. */
function revalidateMyself(): void {
  revalidatePath("/app");
  revalidatePath("/app/myself");
  revalidatePath("/app/settings"); // legacy path — still redirects to Myself
}

export async function saveProfileAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const user = await getSessionUser();
  if (!user) {
    return errorState("Session expired", "Sign in again to update your profile.");
  }

  const result = await updateProfile(user.id, {
    displayName: asString(formData, "displayName"),
    username: asString(formData, "username"),
    bio: asString(formData, "bio"),
    timezone: asString(formData, "timezone"),
    country: asString(formData, "country"),
    preferredLanguage: asString(formData, "preferredLanguage"),
  });

  if (!result.ok) {
    return errorState("Profile not saved", result.message, {
      fieldErrors: result.fieldErrors,
    });
  }

  revalidateMyself();

  return successState(
    "Profile saved",
    "Your profile is up to date across Yep."
  );
}

export async function saveExperienceAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const user = await getSessionUser();
  if (!user) {
    return errorState("Session expired", "Sign in again to update your preferences.");
  }

  const result = await updateExperiencePreferences(user.id, {
    theme: asString(formData, "theme") || "system",
    reducedMotion: formData.get("reducedMotion") === "on",
    density: asString(formData, "density") || "spacious",
    dateStyle: asString(formData, "dateStyle") || "day_month_year",
    defaultLanding: asString(formData, "defaultLanding") || "now",
    motivationalMessages: formData.get("motivationalMessages") === "on",
    informationalPrompts: formData.get("informationalPrompts") === "on",
  });

  if (!result.ok) {
    return errorState("Experience preferences not saved", result.message, {
      fieldErrors: result.fieldErrors,
    });
  }

  revalidateMyself();
  revalidatePath("/app/templates");
  revalidatePath("/app/seasons");

  return successState(
    "Experience preferences saved",
    "How Yep presents itself to you has been updated — it applies on this device immediately and follows your account everywhere."
  );
}

export async function saveNotificationsAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const user = await getSessionUser();
  if (!user) {
    return errorState("Session expired", "Sign in again to update your preferences.");
  }

  const weeklyRaw = asString(formData, "weeklyReviewDay");
  const weeklyReviewDay =
    weeklyRaw === "" ? null : Number.parseInt(weeklyRaw, 10);

  const result = await updateNotificationPreferences(user.id, {
    remindersEnabled: formData.get("remindersEnabled") === "on",
    schedulingStyle: asString(formData, "schedulingStyle"),
    weeklyReviewDay,
  });

  if (!result.ok) {
    return errorState("Notification preferences not saved", result.message, {
      fieldErrors: result.fieldErrors,
    });
  }

  revalidateMyself();

  return successState(
    "Notification preferences saved",
    "Your reminder and rhythm preferences are saved to your account."
  );
}

export type SaveThemeResult =
  | { ok: true }
  | { ok: false; message: string; /** False when there is simply no signed-in account to persist to (guest choice lives on the device). */ canPersist: boolean };

/**
 * Persist the theme preference for the signed-in user (header toggle).
 * Guests get an honest "nothing to persist" result — their theme keeps
 * working from device storage, which is not an error condition.
 */
export async function saveThemeAction(theme: string): Promise<SaveThemeResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Accounts are not configured yet.", canPersist: false };
  }

  const user = await getSessionUser();
  if (!user) {
    return { ok: false, message: "No signed-in session.", canPersist: false };
  }

  const result = await updateThemePreference(user.id, theme);
  if (!result.ok) {
    return { ok: false, message: result.message, canPersist: true };
  }

  return { ok: true };
}
