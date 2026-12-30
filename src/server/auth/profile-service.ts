import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  profileUpdateSchema,
  experiencePreferencesSchema,
  notificationsPreferencesSchema,
  themeValues,
} from "@/lib/validation/profile";
import type {
  ExperiencePreferencesInput,
  NotificationsPreferencesInput,
} from "@/lib/validation/profile";
import { logUserActivity } from "@/server/auth/activity";
import { z } from "zod";

/**
 * Profile & preferences services.
 *
 * All reads/writes run through the RLS-scoped server client: the WHERE
 * clause uses the verified session's user id only — no id is ever
 * accepted from the browser. Column-level grants on user_profiles mean
 * even a bug here could not touch account_status or audit timestamps.
 */

export interface ProfileRow {
  id: string;
  display_name: string | null;
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
  timezone: string;
  country: string | null;
  preferred_language: string;
  account_status: string;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface PreferencesRow {
  user_id: string;
  theme: string;
  scheduling_style: string | null;
  reminder_settings: Record<string, unknown>;
  weekly_review_day: number | null;
  reduced_motion: boolean;
  accessibility_preferences: Record<string, unknown>;
  /** How much room content gets: 'spacious' (default) or 'compact'. */
  density: string;
  /** Optional encouragement copy is shown when true. */
  motivational_messages: boolean;
  /** In-app hints and gentle nudges are shown when true. */
  informational_prompts: boolean;
  /** Signed-in entry redirect: 'now' | 'seasons' | 'templates'. */
  default_landing: string;
  /** Date presentation: 'day_month_year' | 'month_day_year' | 'iso'. */
  date_style: string;
  created_at: string;
  updated_at: string;
}

/** Read the signed-in user's profile (null when absent). */
export async function getProfile(userId: string): Promise<ProfileRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error(`[profile] read failed for ${userId}: ${error.message}`);
    return null;
  }
  return (data as ProfileRow) ?? null;
}

/** Read the signed-in user's preferences (null when absent). */
export async function getPreferences(userId: string): Promise<PreferencesRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error(`[preferences] read failed for ${userId}: ${error.message}`);
    return null;
  }
  return (data as PreferencesRow) ?? null;
}

/**
 * Ensure profile + preferences rows exist for the signed-in user.
 *
 * The signup trigger provisions both rows; this self-heal covers
 * accounts created before that trigger existed (or via admin imports)
 * so pages never render half-built states. Insert rights are granted
 * for the owner's own row only.
 */
export async function ensureProfile(
  userId: string,
  fallbackDisplayName: string | null
): Promise<void> {
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (!profile) {
    const { error } = await supabase.from("user_profiles").insert({
      id: userId,
      display_name: fallbackDisplayName,
    });
    if (error) {
      console.error(`[profile] self-heal insert failed for ${userId}: ${error.message}`);
    }
  }

  const { data: prefs } = await supabase
    .from("user_preferences")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (!prefs) {
    const { error } = await supabase
      .from("user_preferences")
      .insert({ user_id: userId });
    if (error) {
      console.error(`[preferences] self-heal insert failed for ${userId}: ${error.message}`);
    }
  }
}

export type ProfileUpdateResult =
  | { ok: true }
  | { ok: false; fieldErrors: Record<string, string>; message: string };

/**
 * Validate and apply a profile update for the signed-in user.
 * Only the fields permitted by the validation schema (and the
 * database column grants) are ever written.
 */
export async function updateProfile(
  userId: string,
  input: unknown
): Promise<ProfileUpdateResult> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: flattenFieldErrors(parsed.error),
      message: "Check the highlighted fields.",
    };
  }

  const data = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase
    .from("user_profiles")
    .update({
      display_name: data.displayName,
      // Empty string normalises to NULL — usernames stay optional.
      username: data.username ? data.username : null,
      // Same normalisation for the optional personal introduction.
      bio: data.bio ? data.bio : null,
      timezone: data.timezone,
      country: data.country ? data.country : null,
      preferred_language: data.preferredLanguage,
    })
    .eq("id", userId);

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        fieldErrors: { username: "That username is already taken." },
        message: "That username is already taken.",
      };
    }
    console.error(`[profile] update failed for ${userId}: ${error.code} ${error.message}`);
    return {
      ok: false,
      fieldErrors: {},
      message: "We couldn't save your profile right now. Please try again.",
    };
  }

  await logUserActivity(userId, "profile_updated");
  return { ok: true };
}

export type PreferencesUpdateResult =
  | { ok: true }
  | { ok: false; fieldErrors: Record<string, string>; message: string };

/**
 * Update only the theme column for the signed-in user. Used by the
 * header theme toggle so the account preference stays current even
 * when the full preferences form is never opened. Everything else in
 * the row is left untouched.
 */
export async function updateThemePreference(
  userId: string,
  input: unknown
): Promise<PreferencesUpdateResult> {
  const parsed = z.enum(themeValues).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: { theme: "Unknown theme value." },
      message: "Unknown theme value.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_preferences")
    .update({ theme: parsed.data })
    .eq("user_id", userId);

  if (error) {
    console.error(`[preferences] theme update failed for ${userId}: ${error.code} ${error.message}`);
    return {
      ok: false,
      fieldErrors: {},
      message: "We couldn't save your theme right now. Please try again.",
    };
  }

  return { ok: true };
}

/**
 * Validate and apply the appearance & experience preferences for the
 * signed-in user. Only the columns this section owns are written — the
 * notification columns are left untouched so the two forms never
 * overwrite each other.
 */
export async function updateExperiencePreferences(
  userId: string,
  input: unknown
): Promise<PreferencesUpdateResult> {
  const parsed = experiencePreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: flattenFieldErrors(parsed.error),
      message: "Check the highlighted fields.",
    };
  }

  const data = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase
    .from("user_preferences")
    .update({
      theme: data.theme,
      reduced_motion: data.reducedMotion,
      density: data.density,
      date_style: data.dateStyle,
      default_landing: data.defaultLanding,
      motivational_messages: data.motivationalMessages,
      informational_prompts: data.informationalPrompts,
    })
    .eq("user_id", userId);

  if (error) {
    console.error(`[preferences] experience update failed for ${userId}: ${error.code} ${error.message}`);
    return {
      ok: false,
      fieldErrors: {},
      message: "We couldn't save your experience preferences right now. Please try again.",
    };
  }

  await logUserActivity(userId, "account_settings_changed");
  return { ok: true };
}

/**
 * Validate and apply the notification & rhythm preferences for the
 * signed-in user. Only the columns this section owns are written.
 * Reminder and scheduling settings live in jsonb/scalar columns so the
 * shape can evolve without migrations.
 */
export async function updateNotificationPreferences(
  userId: string,
  input: unknown
): Promise<PreferencesUpdateResult> {
  const parsed = notificationsPreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: flattenFieldErrors(parsed.error),
      message: "Check the highlighted fields.",
    };
  }

  const data = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase
    .from("user_preferences")
    .update({
      scheduling_style: data.schedulingStyle ? data.schedulingStyle : null,
      weekly_review_day: data.weeklyReviewDay,
      reminder_settings: { enabled: data.remindersEnabled },
    })
    .eq("user_id", userId);

  if (error) {
    console.error(`[preferences] notifications update failed for ${userId}: ${error.code} ${error.message}`);
    return {
      ok: false,
      fieldErrors: {},
      message: "We couldn't save your notification preferences right now. Please try again.",
    };
  }

  await logUserActivity(userId, "account_settings_changed");
  return { ok: true };
}

function flattenFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}

export type {
  ExperiencePreferencesInput,
  NotificationsPreferencesInput,
};
