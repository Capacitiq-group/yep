import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  aboutYouSchema,
  clampOnboardingStep,
  firstFocusSchema,
  focusAreasSchema,
  joiningReasonsSchema,
  startingPointSchema,
  workStyleSchema,
  onboardingLastStep,
  type OnboardingAnswers,
} from "@/lib/validation/onboarding";
import { displayNameSchema } from "@/lib/validation/auth";
import type { Result } from "@/types";

/**
 * Onboarding services (Stage 05).
 *
 * All reads/writes run through the RLS-scoped server client: the user
 * id always comes from the verified session — never from the browser.
 * Row-level security plus the column grants from migration 0003 mean
 * even a bug here could not touch another user's row or set
 * `completed_at` / `onboarding_completed` directly; completion goes
 * through the `complete_user_onboarding()` SECURITY DEFINER RPC.
 */

export interface OnboardingRow {
  user_id: string;
  current_step: number;
  occupation_status: string | null;
  life_categories: string[];
  joining_reasons: string[];
  joining_notes: string | null;
  planning_frequency: string | null;
  planning_style: string | null;
  reminder_preference: string | null;
  first_focus_title: string | null;
  first_focus_outcome: string | null;
  starting_path: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnboardingStatus {
  /** `user_profiles.onboarding_completed` — the gate field. */
  completed: boolean;
  /** Persisted step pointer, clamped to 1–8. */
  currentStep: number;
}

/** Read the user's saved onboarding answers (null when never started). */
export async function getOnboardingRow(
  userId: string
): Promise<OnboardingRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_onboarding")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error(`[onboarding] read failed for ${userId}: ${error.message}`);
    return null;
  }
  return (data as OnboardingRow) ?? null;
}

/**
 * Read the full gate status: completion (from the profile) plus the
 * saved step pointer. Database failures report "not completed" — the
 * gate fails closed, which is honest: without a readable state the
 * safest destination is onboarding, not the guarded app.
 */
export async function getOnboardingStatus(
  userId: string
): Promise<OnboardingStatus> {
  const supabase = await createClient();

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("onboarding_completed")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) {
    console.error(
      `[onboarding] profile read failed for ${userId}: ${profileError.message}`
    );
  }

  const row = await getOnboardingRow(userId);

  return {
    completed: Boolean(profile?.onboarding_completed) && !profileError,
    currentStep: clampOnboardingStep(row?.current_step ?? 1),
  };
}

/**
 * Where a signed-in user should land right now: the resume step while
 * onboarding is unfinished, the app home once it is done. Used by the
 * post-authentication redirects (login, registration) so users are
 * never dropped into a generic destination and then bounced again.
 */
export async function getOnboardingResumePath(userId: string): Promise<string> {
  const status = await getOnboardingStatus(userId);
  return resumePathForStatus(status);
}

/** Pure mapping — exported for tests. */
export function resumePathForStatus(status: OnboardingStatus): string {
  if (status.completed) return "/app/now";
  // Clamp again here: the function is part of the public contract and
  // must never emit an out-of-range step, whatever the caller passed.
  return `/onboarding/step/${clampOnboardingStep(status.currentStep)}`;
}

/**
 * Persist a step's answers and advance the saved step pointer.
 *
 * Upsert semantics: the row is created on first save and updated on
 * every later save (revisited steps simply overwrite their own
 * answers — onboarding state is provisional by design, not
 * append-only history like progress records).
 *
 * `targetStep` is the step the user is on; the pointer advances to
 * `targetStep + 1` (capped at the final step) so resuming lands on
 * the next unsaved step.
 */
export async function saveOnboardingStep(
  userId: string,
  targetStep: number,
  answers: OnboardingAnswers
): Promise<Result<null, string>> {
  const supabase = await createClient();

  const nextStep = Math.min(
    Math.max(targetStep, 1) + 1,
    onboardingLastStep
  );

  const { error } = await supabase
    .from("user_onboarding")
    .upsert(
      {
        user_id: userId,
        current_step: nextStep,
        ...onboardingAnswersToColumns(answers),
      },
      { onConflict: "user_id" }
    );

  if (error) {
    console.error(
      `[onboarding] save failed for ${userId} (step ${targetStep}): ${error.message}`
    );
    return { ok: false, error: error.message };
  }

  return { ok: true, data: null };
}

/**
 * Persist the optional preferred name chosen during onboarding onto
 * the existing profile row (`user_profiles.display_name` — the same
 * field the Myself settings form edits; no duplicate profile store).
 */
export async function savePreferredName(
  userId: string,
  input: unknown
): Promise<Result<null, string>> {
  const parsed = displayNameSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter a name between 2 and 60 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_profiles")
    .update({ display_name: parsed.data })
    .eq("id", userId);

  if (error) {
    console.error(
      `[onboarding] preferred-name save failed for ${userId}: ${error.message}`
    );
    return { ok: false, error: error.message };
  }

  return { ok: true, data: null };
}

/**
 * Mark onboarding complete through the trusted RPC (identity comes
 * from the JWT server-side). Idempotent — repeated submissions keep
 * the original completion timestamp.
 */
export async function completeOnboarding(
  userId: string
): Promise<Result<null, string>> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_user_onboarding");

  if (error) {
    console.error(
      `[onboarding] completion failed for ${userId}: ${error.message}`
    );
    return { ok: false, error: error.message };
  }

  return { ok: true, data: null };
}

/**
 * Map the camelCase answers produced by the validation schemas onto
 * the snake_case columns of `user_onboarding`. Only the keys present
 * in `answers` are emitted: each step owns its own columns, so saving
 * step 6 must never overwrite the answers saved at step 3. (A key
 * present with `null` IS emitted — revisiting a step and clearing a
 * choice is a legitimate explicit update.)
 */
export function onboardingAnswersToColumns(
  answers: OnboardingAnswers
): Record<string, string | string[] | null> {
  const columns: Record<string, string | string[] | null> = {};

  // Each key is emitted only when present: a step save writes its own
  // columns and leaves the other steps' answers untouched. An explicit
  // null (revisiting a step and clearing a choice) IS written.
  if ("occupationStatus" in answers) {
    columns.occupation_status = answers.occupationStatus ?? null;
  }
  if ("lifeCategories" in answers) {
    // NOT NULL column — an absent array degrades to the empty array.
    columns.life_categories = answers.lifeCategories ?? [];
  }
  if ("joiningReasons" in answers) {
    columns.joining_reasons = answers.joiningReasons ?? [];
  }
  if ("joiningNotes" in answers) {
    columns.joining_notes = answers.joiningNotes ?? null;
  }
  if ("planningFrequency" in answers) {
    columns.planning_frequency = answers.planningFrequency ?? null;
  }
  if ("planningStyle" in answers) {
    columns.planning_style = answers.planningStyle ?? null;
  }
  if ("reminderPreference" in answers) {
    columns.reminder_preference = answers.reminderPreference ?? null;
  }
  if ("startingPath" in answers) {
    columns.starting_path = answers.startingPath ?? null;
  }
  if ("firstFocusTitle" in answers) {
    columns.first_focus_title = answers.firstFocusTitle ?? null;
  }
  if ("firstFocusOutcome" in answers) {
    columns.first_focus_outcome = answers.firstFocusOutcome ?? null;
  }

  return columns;
}

/* ── Step schema dispatch (shared by the server action) ─────────────── */

/**
 * Validate one step's FormData-ready payload with the schema that owns
 * that step. Kept in the service layer so the action stays thin and
 * the mapping is unit-testable.
 */
export function validateStepAnswers(
  step: number,
  payload: unknown
): { ok: true; answers: OnboardingAnswers } | { ok: false; error: string } {
  switch (step) {
    case 2: {
      const parsed = aboutYouSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "Check your details." };
      return {
        ok: true,
        answers: {
          occupationStatus: parsed.data.occupationStatus ?? null,
        },
      };
    }
    case 3: {
      const parsed = focusAreasSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "Check your selection." };
      return { ok: true, answers: { lifeCategories: parsed.data.lifeCategories } };
    }
    case 4: {
      const parsed = joiningReasonsSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "Check your details." };
      return {
        ok: true,
        answers: {
          joiningReasons: parsed.data.joiningReasons,
          joiningNotes: parsed.data.joiningNotes
            ? parsed.data.joiningNotes
            : null,
        },
      };
    }
    case 5: {
      const parsed = workStyleSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "Check your selection." };
      return {
        ok: true,
        answers: {
          planningFrequency: parsed.data.planningFrequency ?? null,
          planningStyle: parsed.data.planningStyle ?? null,
          reminderPreference: parsed.data.reminderPreference ?? null,
        },
      };
    }
    case 6: {
      const parsed = firstFocusSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: "Check your first focus." };
      return {
        ok: true,
        answers: {
          firstFocusTitle: parsed.data.firstFocusTitle
            ? parsed.data.firstFocusTitle
            : null,
          firstFocusOutcome: parsed.data.firstFocusOutcome
            ? parsed.data.firstFocusOutcome
            : null,
        },
      };
    }
    case 7: {
      const parsed = startingPointSchema.safeParse(payload);
      if (!parsed.success) {
        return { ok: false, error: "Choose a starting point to continue." };
      }
      return { ok: true, answers: { startingPath: parsed.data.startingPath } };
    }
    default:
      // Steps 1 and 8 collect no answers; nothing to persist here.
      return { ok: true, answers: {} };
  }
}
