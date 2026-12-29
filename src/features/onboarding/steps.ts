/**
 * Onboarding step definitions and display copy (Stage 05).
 *
 * The wizard's structure lives here as data: seven steps, their
 * headings and leads, and the labelled choices for every question.
 * Machine-readable values come from `src/lib/validation/onboarding.ts`
 * (shared with the server actions and the database check
 * constraints); this module holds only presentation copy, so the
 * wording can be edited without touching validation or SQL.
 */

import type {
  JoiningReason,
  LifeCategory,
  OccupationStatus,
  PlanningFrequency,
  PlanningStyle,
  ReminderPreference,
  StartingPath,
} from "@/lib/validation/onboarding";

export interface OnboardingStepMeta {
  id: number;
  /** Short label used by the progress indicator. */
  label: string;
  /** Page heading (h1). */
  heading: string;
  /** Supporting lead under the heading. */
  lead: string;
}

/**
 * The eight steps, in order. Ids match `current_step` in the database.
 * Step 6 (Stage 08) collects the optional first-focus sketch that
 * prefills the first Season draft; starting point and completion moved
 * to 7 and 8 accordingly.
 */
export const onboardingSteps: OnboardingStepMeta[] = [
  {
    id: 1,
    label: "Welcome",
    heading: "Your life. Your direction. Your pace.",
    lead: "Yep helps you turn intentions into manageable plans, make adjustments when life changes, and keep a record of the progress you make along the way.",
  },
  {
    id: 2,
    label: "About you",
    heading: "About you",
    lead: "So Yep can greet you properly. Everything here is optional — skip whatever you would rather not share.",
  },
  {
    id: 3,
    label: "What matters",
    heading: "What matters to you?",
    lead: "Pick the areas of life you would like to work on. Choose one, several, or none for now — you can change these at any time.",
  },
  {
    id: 4,
    label: "Your reason",
    heading: "What brings you to Yep?",
    lead: "There is no wrong answer here, and none of this is a commitment. It just helps Yep understand where you are starting from.",
  },
  {
    id: 5,
    label: "How you work",
    heading: "How do you prefer to work?",
    lead: "Practical preferences that help Yep shape planning around you — adjust them whenever your rhythm changes.",
  },
  {
    id: 6,
    label: "First focus",
    heading: "What would you like to work on first?",
    lead: "One thing is plenty. Say what's on your mind and it becomes the starting point for your first Season — or skip it and start from a blank slate. Either way is fine.",
  },
  {
    id: 7,
    label: "Starting point",
    heading: "What would you like to start with?",
    lead: "There is no perfect way to begin. Pick what feels right today — every path stays open later.",
  },
  {
    id: 8,
    label: "All set",
    heading: "Your next chapter starts here.",
    lead: "There's no perfect way to make progress. Start where you are, adjust when you need to, and keep moving in a direction that matters to you.",
  },
];

export function getOnboardingStep(step: number): OnboardingStepMeta {
  return (
    onboardingSteps.find((entry) => entry.id === step) ?? onboardingSteps[0]
  );
}

/** The four Yep concepts introduced on the welcome step. */
export const conceptIntroductions = [
  {
    title: "Scenes",
    body: "The actions and experiences of individual days — what you actually did.",
  },
  {
    title: "Episodes",
    body: "Weekly reflections and progress — the story of how each week went.",
  },
  {
    title: "Seasons",
    body: "Longer-term periods of personal development, about ninety days at a time.",
  },
  {
    title: "My Story",
    body: "A timeline of your progress and experiences, kept honestly.",
  },
] as const;

/** Welcome-step reassurance, kept deliberately short. */
export const welcomeReassurance =
  "You don't need to have your whole life figured out. One small intention is enough — Yep adapts when life changes.";

/* ── Step 2 — About you ─────────────────────────────────────────────── */

export const occupationStatusOptions: Array<{
  value: OccupationStatus;
  label: string;
}> = [
  { value: "student", label: "Student" },
  { value: "employed", label: "Employed" },
  { value: "self_employed", label: "Self-employed" },
  { value: "business_owner", label: "Business owner" },
  { value: "between_opportunities", label: "Between opportunities" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

/* ── Step 3 — Focus areas ───────────────────────────────────────────── */

export const lifeCategoryOptions: Array<{
  value: LifeCategory;
  label: string;
  description: string;
}> = [
  {
    value: "money_finance",
    label: "Money & Finance",
    description: "Budgets, saving, debt and the decisions that shape them.",
  },
  {
    value: "education_learning",
    label: "Education & Learning",
    description: "Studies, courses, skills and everything you want to understand.",
  },
  {
    value: "business_career",
    label: "Business & Career",
    description: "Your work, ventures, clients and professional direction.",
  },
  {
    value: "personal_development",
    label: "Personal Development",
    description: "Habits, mindsets, creative pursuits and personal growth.",
  },
  {
    value: "life_events",
    label: "Life Events & Experiences",
    description: "Moves, milestones, travels and the big moments worth planning for.",
  },
  {
    value: "wellbeing_relationships",
    label: "Wellbeing & Relationships",
    description: "Health, energy, and the people who matter to you.",
  },
];

/* ── Step 4 — Reasons for joining ───────────────────────────────────── */

export const joiningReasonOptions: Array<{
  value: JoiningReason;
  label: string;
}> = [
  { value: "get_organised", label: "I want to become more organised." },
  { value: "achieve_goals", label: "I want to achieve specific goals." },
  { value: "manage_money", label: "I want to manage my money better." },
  {
    value: "education_career",
    label: "I want to improve my education or career.",
  },
  { value: "better_routines", label: "I want to build better routines." },
  {
    value: "life_milestone",
    label: "I am working towards an important life milestone.",
  },
  { value: "understand_progress", label: "I want to understand my progress." },
  { value: "still_figuring_out", label: "I am still figuring things out." },
];

/* ── Step 5 — Working preferences ───────────────────────────────────── */

export const planningFrequencyOptions: Array<{
  value: PlanningFrequency;
  label: string;
  description: string;
}> = [
  {
    value: "daily",
    label: "Daily",
    description: "A small planning moment every day.",
  },
  {
    value: "weekly",
    label: "Weekly",
    description: "One planning moment each week.",
  },
  {
    value: "monthly",
    label: "Monthly",
    description: "The long view, revisited monthly.",
  },
  {
    value: "flexible",
    label: "Flexible",
    description: "Whatever the week needs, when it needs it.",
  },
];

export const planningStyleOptions: Array<{
  value: PlanningStyle;
  label: string;
  description: string;
}> = [
  {
    value: "structured",
    label: "Give me structure and guidance",
    description: "Clear suggestions and a shaped plan.",
  },
  {
    value: "simple",
    label: "Keep things simple and flexible",
    description: "Light scaffolding, plenty of room to move.",
  },
  {
    value: "custom",
    label: "Let me customise everything",
    description: "Full control over shapes and details.",
  },
];

export const reminderPreferenceOptions: Array<{
  value: ReminderPreference;
  label: string;
  description: string;
}> = [
  {
    value: "regular",
    label: "Remind me regularly",
    description: "Gentle nudges about your plans.",
  },
  {
    value: "important_only",
    label: "Only notify me about important things",
    description: "Quiet by default, loud when it counts.",
  },
  {
    value: "none",
    label: "No reminders for now",
    description: "You can switch these on later at any time.",
  },
];

export const reminderPermissionNote =
  "Yep never asks for device permissions during onboarding. Notifications are only requested if you switch a reminder feature on yourself.";

/* ── Step 6 (Stage 08) — Your first focus ───────────────────────── */

/** Reassurance shown under the two optional first-focus fields. */
export const firstFocusReassurance =
  "Both answers are optional, nothing is a commitment, and your first Season stays fully editable once it exists.";

/* ── Step 7 — Starting point ────────────────────────────────────── */

export const startingPathOptions: Array<{
  value: StartingPath;
  label: string;
  description: string;
}> = [
  {
    value: "explore",
    label: "Explore Yep",
    description: "Step in without creating a goal or a plan. Look around and get the feel of it.",
  },
  {
    value: "template",
    label: "Start with a template",
    description: "Browse the Template Library for ready-made starting points you can make your own.",
  },
  {
    value: "custom",
    label: "Build something of my own",
    description: "Start shaping a plan that fits your life — your first-focus sketch comes along as a starting draft.",
  },
];

/** Honest completion-screen note per starting path. */
export const startingPathFollowUp: Record<StartingPath, string> = {
  explore:
    "Now Playing is your home base — have a look around. Nothing is expected of you.",
  template:
    "The Template Library is ready whenever you are — every template is a starting point, not an assignment.",
  custom:
    "Your first Season is waiting to be shaped. Everything you said about your first focus is already drafted — change anything and start it when it feels right.",
};
