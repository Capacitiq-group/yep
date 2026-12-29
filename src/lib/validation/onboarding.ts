/**
 * Shared validation schemas and reference lists for the Stage 05
 * onboarding experience.
 *
 * The same schemas run in the client step components (UX) and the
 * server actions (security); the database check constraints in
 * migration 0003 are the final backstop. Every choice in onboarding
 * is optional by product philosophy — "none" is always a valid answer.
 *
 * Values are stable machine identifiers (snake_case) so they can be
 * stored, queried and reused by later stages without translation.
 * Display copy lives in `src/features/onboarding/steps.ts`.
 */

import { z } from "zod";

import { displayNameSchema } from "@/lib/validation/auth";

/* ── Reference values (mirrored by migrations 0003 + 0006 check constraints) ── */

export const onboardingStepCount = 8;
export const onboardingFirstStep = 1;
export const onboardingLastStep = onboardingStepCount;

/** The step that collects the optional first-focus sketch (Stage 08). */
export const onboardingFirstFocusStep = 6;
/** The starting-point step, moved to 7 when the first-focus step joined. */
export const onboardingStartingPointStep = 7;
/** Length limits shared with the Season draft (a first-focus sketch can flow straight into a Season). */
export const firstFocusTitleMaxLength = 160;
export const firstFocusOutcomeMaxLength = 2000;

export const occupationStatusValues = [
  "student",
  "employed",
  "self_employed",
  "business_owner",
  "between_opportunities",
  "other",
  "prefer_not_to_say",
] as const;

export const lifeCategoryValues = [
  "money_finance",
  "education_learning",
  "business_career",
  "personal_development",
  "life_events",
  "wellbeing_relationships",
] as const;

export const joiningReasonValues = [
  "get_organised",
  "achieve_goals",
  "manage_money",
  "education_career",
  "better_routines",
  "life_milestone",
  "understand_progress",
  "still_figuring_out",
] as const;

export const planningFrequencyValues = [
  "daily",
  "weekly",
  "monthly",
  "flexible",
] as const;

export const planningStyleValues = [
  "structured",
  "simple",
  "custom",
] as const;

export const reminderPreferenceValues = [
  "regular",
  "important_only",
  "none",
] as const;

export const startingPathValues = [
  "explore",
  "template",
  "custom",
] as const;

export type OccupationStatus = (typeof occupationStatusValues)[number];
export type LifeCategory = (typeof lifeCategoryValues)[number];
export type JoiningReason = (typeof joiningReasonValues)[number];
export type PlanningFrequency = (typeof planningFrequencyValues)[number];
export type PlanningStyle = (typeof planningStyleValues)[number];
export type ReminderPreference = (typeof reminderPreferenceValues)[number];
export type StartingPath = (typeof startingPathValues)[number];

/* ── Step navigation helpers ────────────────────────────────────────── */

/**
 * Parse a step route parameter into a valid step number. Invalid or
 * out-of-range input clamps into range rather than erroring: a wrong
 * URL should never break the flow, it should land on a sensible step.
 * Numeric input (the saved `current_step`) is used as-is; strings are
 * prefix-parsed ("4.5" → 4) like every URL parameter in the app.
 */
export function parseOnboardingStep(value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number.parseInt(value, 10)
        : NaN;
  if (!Number.isInteger(parsed)) return onboardingFirstStep;
  return Math.min(
    Math.max(parsed, onboardingFirstStep),
    onboardingLastStep
  );
}

/**
 * The step a user should resume from, given the persisted
 * `current_step`. Same clamping as `parseOnboardingStep` so stale or
 * corrupt saved values degrade to a sensible step instead of breaking.
 */
export function clampOnboardingStep(value: unknown): number {
  return parseOnboardingStep(value);
}

/* ── Per-step schemas ───────────────────────────────────────────────── */

/**
 * Step 2 — About you. Everything optional: the signup display name
 * already exists, so an empty preferred name keeps the current one.
 */
export const aboutYouSchema = z.object({
  preferredName: displayNameSchema.optional().or(z.literal("")),
  occupationStatus: z.enum(occupationStatusValues).optional(),
});

/** Step 3 — Focus areas. One, several or none. */
export const focusAreasSchema = z.object({
  lifeCategories: z.array(z.enum(lifeCategoryValues)).max(lifeCategoryValues.length),
});

/** Step 4 — Reasons for joining, plus an optional free-text note. */
export const joiningReasonsSchema = z.object({
  joiningReasons: z.array(z.enum(joiningReasonValues)).max(joiningReasonValues.length),
  joiningNotes: z
    .string()
    .trim()
    .max(500, "Keep this under 500 characters — a sentence or two is plenty.")
    .optional()
    .or(z.literal("")),
});

/** Step 5 — Practical working preferences. */
export const workStyleSchema = z.object({
  planningFrequency: z.enum(planningFrequencyValues).optional(),
  planningStyle: z.enum(planningStyleValues).optional(),
  reminderPreference: z.enum(reminderPreferenceValues).optional(),
});

/**
 * Step 6 (Stage 08) — Your first focus. Both answers are optional and
 * exist only to prefill the first Season draft; skipping either starts
 * from a blank slate. Limits match the Season schemas so the sketch
 * can flow into a real Season without trimming.
 */
export const firstFocusSchema = z.object({
  firstFocusTitle: z
    .string()
    .trim()
    .max(
      firstFocusTitleMaxLength,
      "Keep it under 160 characters — a direction, not a paragraph."
    )
    .optional()
    .or(z.literal("")),
  firstFocusOutcome: z
    .string()
    .trim()
    .max(
      firstFocusOutcomeMaxLength,
      "Keep it under 2000 characters."
    )
    .optional()
    .or(z.literal("")),
});

/** Step 7 — Starting point. */
export const startingPointSchema = z.object({
  startingPath: z.enum(startingPathValues),
});

/**
 * Destinations the completion action may redirect to. Restricted to
 * real post-onboarding homes so the action can never become an open
 * redirect. `custom` now leads straight into the guided first-Season
 * builder (Stage 08).
 */
export const completionDestinations = [
  "/app/now",
  "/app/templates",
  "/app/seasons/new/own?first=1",
] as const;

/** The completion destination for each starting path (server-side only). */
export const startingPathDestinations: Record<StartingPath, string> = {
  explore: "/app/now",
  template: "/app/templates",
  custom: "/app/seasons/new/own?first=1",
};

export function resolveCompletionDestination(value: unknown): string {
  const candidate =
    typeof value === "string" && value.length <= 64 ? value : "";
  return (completionDestinations as readonly string[]).includes(candidate)
    ? candidate
    : "/app/now";
}

/* ── Types ──────────────────────────────────────────────────────────── */

export type AboutYouInput = z.infer<typeof aboutYouSchema>;
export type FocusAreasInput = z.infer<typeof focusAreasSchema>;
export type JoiningReasonsInput = z.infer<typeof joiningReasonsSchema>;
export type WorkStyleInput = z.infer<typeof workStyleSchema>;
export type FirstFocusInput = z.infer<typeof firstFocusSchema>;
export type StartingPointInput = z.infer<typeof startingPointSchema>;

/**
 * The editable slice of a `user_onboarding` row — what a step save is
 * allowed to write. `completed_at` is deliberately absent: only the
 * `complete_user_onboarding()` RPC can set it.
 */
export interface OnboardingAnswers {
  currentStep?: number;
  occupationStatus?: OccupationStatus | null;
  lifeCategories?: LifeCategory[];
  joiningReasons?: JoiningReason[];
  joiningNotes?: string | null;
  planningFrequency?: PlanningFrequency | null;
  planningStyle?: PlanningStyle | null;
  reminderPreference?: ReminderPreference | null;
  firstFocusTitle?: string | null;
  firstFocusOutcome?: string | null;
  startingPath?: StartingPath | null;
}
