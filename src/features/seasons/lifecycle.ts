import type {
  ActivityOutcomeValue,
  ActivityPriority,
  ActivityStatus,
  MilestoneStatus,
  SeasonStatus,
} from "@/features/seasons/types";

/**
 * Season lifecycle — the single source of truth for what each status
 * means, how statuses may change, and how the UI presents them.
 *
 * Rules encoded here (product requirements, Stage 07 §15):
 *  - A paused Season must not continue appearing as an active priority.
 *  - A waiting Season is distinguishable from a paused Season.
 *  - An abandoned Season retains its history and may be revisited.
 *  - A completed Season retains its milestones and activity history,
 *    and may be reopened without destroying the original completion
 *    record (the completion lives on as a timeline event).
 *  - Contradictory lifecycle states are impossible: transitions not in
 *    ALLOWED_TRANSITIONS are refused by the service layer.
 */

export interface SeasonStatusMeta {
  label: string;
  /** One honest sentence about what this status means. */
  description: string;
  /** Badge chip tone used across the UI. */
  tone: "neutral" | "accent" | "positive" | "warning" | "danger" | "info" | "outline";
}

export const seasonStatusMeta: Record<SeasonStatus, SeasonStatusMeta> = {
  draft: {
    label: "Draft",
    description: "Shaped but not started yet — nothing is expected of it.",
    tone: "neutral",
  },
  active: {
    label: "Active",
    description: "In motion — this is where your attention goes.",
    tone: "accent",
  },
  paused: {
    label: "Paused",
    description: "Deliberately set down by you. It won't nag you as a priority.",
    tone: "warning",
  },
  waiting: {
    label: "Waiting",
    description: "Progress depends on someone or something outside your control.",
    tone: "info",
  },
  completed: {
    label: "Completed",
    description: "Carried to its outcome. The full history stays yours.",
    tone: "positive",
  },
  archived: {
    label: "Archived",
    description: "Filed away, kept safe. Nothing is deleted.",
    tone: "outline",
  },
  abandoned: {
    label: "Set down",
    description: "A direction you stepped away from — the record stays honest.",
    tone: "danger",
  },
};

/**
 * Allowed lifecycle transitions. `archived` is a filing state reachable
 * from draft, completed and abandoned; `active` is the resumption point
 * from paused, waiting, completed (reopen) and abandoned (revisit).
 */
export const ALLOWED_SEASON_TRANSITIONS: Record<SeasonStatus, SeasonStatus[]> = {
  draft: ["active", "abandoned", "archived"],
  active: ["paused", "waiting", "completed", "abandoned"],
  paused: ["active", "abandoned"],
  waiting: ["active", "abandoned"],
  completed: ["archived", "active"],
  abandoned: ["active", "archived"],
  archived: [],
};

export function canTransitionSeason(from: SeasonStatus, to: SeasonStatus): boolean {
  return ALLOWED_SEASON_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Statuses that count as "in motion" for Now Playing priorities. */
export const ACTIVE_SEASON_STATUSES: SeasonStatus[] = ["active"];

/** Statuses grouped into the calm "not current" section of My Seasons. */
export const SETTLED_SEASON_STATUSES: SeasonStatus[] = ["completed", "archived", "abandoned"];

/* ── Milestones ─────────────────────────────────────────────────────── */

export const milestoneStatusMeta: Record<MilestoneStatus, { label: string; tone: "neutral" | "positive" }> = {
  active: { label: "In progress", tone: "neutral" },
  completed: { label: "Reached", tone: "positive" },
};

/* ── Activities ─────────────────────────────────────────────────────── */

export const activityStatusMeta: Record<
  ActivityStatus,
  { label: string; tone: "neutral" | "accent" | "positive" | "warning" | "info" | "outline" | "danger" }
> = {
  todo: { label: "Open", tone: "neutral" },
  done: { label: "Done", tone: "positive" },
  paused: { label: "Paused", tone: "warning" },
  waiting: { label: "Waiting on someone", tone: "info" },
  cancelled: { label: "Dropped", tone: "outline" },
};

export const activityPriorityMeta: Record<ActivityPriority, { label: string }> = {
  low: { label: "Low" },
  normal: { label: "Normal" },
  high: { label: "High" },
};

/* ── Completion outcomes (§18) ──────────────────────────────────────── */

export interface OutcomeMeta {
  label: string;
  /** The sentence under the choice in the outcome dialog. */
  description: string;
  /** `true` when recording this outcome closes the activity. */
  closesActivity: boolean;
  tone: "positive" | "neutral" | "info" | "warning";
}

/**
 * The four honest outcomes. `done` and `done_differently` complete the
 * activity; `couldnt` and `partial` keep it open — recorded honestly,
 * never silently auto-completed, never punished.
 */
export const outcomeMeta: Record<ActivityOutcomeValue, OutcomeMeta> = {
  done: {
    label: "Done",
    description: "You completed it as planned.",
    closesActivity: true,
    tone: "positive",
  },
  couldnt: {
    label: "Couldn't",
    description: "It didn't happen today. That's information, not failure.",
    closesActivity: false,
    tone: "neutral",
  },
  done_differently: {
    label: "Done differently",
    description: "You moved it forward another way. That counts.",
    closesActivity: true,
    tone: "info",
  },
  partial: {
    label: "Partial progress",
    description: "Some of it happened. Note what was achieved and what remains.",
    closesActivity: false,
    tone: "warning",
  },
};

export const outcomeOrder: ActivityOutcomeValue[] = ["done", "done_differently", "partial", "couldnt"];

/* ── Timeline events (§23) ──────────────────────────────────────────── */

export interface TimelineEventMeta {
  /** Sentence fragment; the event copy completes with real metadata. */
  label: string;
  tone: "accent" | "positive" | "info" | "neutral" | "warning";
}

export const timelineEventMeta: Record<string, TimelineEventMeta> = {
  season_created: { label: "Season started", tone: "accent" },
  milestone_completed: { label: "Milestone reached", tone: "positive" },
  activity_completed: { label: "Activity completed", tone: "positive" },
  partial_progress: { label: "Partial progress recorded", tone: "info" },
  season_paused: { label: "Season paused", tone: "warning" },
  season_resumed: { label: "Season resumed", tone: "accent" },
  season_completed: { label: "Season completed", tone: "positive" },
  season_reopened: { label: "Season revisited", tone: "accent" },
  season_abandoned: { label: "Season set down", tone: "neutral" },
  plan_adjusted: { label: "Plan adjusted", tone: "info" },
  weekly_review_saved: { label: "Weekly review saved", tone: "accent" },
};

/** Plot Twist examples offered in the dialog (§19). */
export const plotTwistExamples: string[] = [
  "Income changed",
  "An unexpected expense appeared",
  "A deadline moved",
  "A job opportunity showed up",
  "Personal circumstances changed",
  "Something outside my control is delaying progress",
];
