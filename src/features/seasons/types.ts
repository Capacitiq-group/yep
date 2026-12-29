import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Banknote,
  Briefcase,
  GraduationCap,
  HeartPulse,
  Plane,
  Sparkle,
} from "lucide-react";

/**
 * Season & Planning Engine domain types (Stage 07).
 *
 * A Season is a flexible planning and progress period — approximately
 * ninety days is a suggestion, never a requirement. Day = Scene,
 * Week = Episode. The engine adapts to the user's circumstances: no
 * forced target dates, no punitive streaks, no erased history.
 *
 * These types mirror supabase/migrations/0005_season_planning_engine.sql
 * (via the generated-style database types) and are shared by pages,
 * components and server services.
 */
export type SeasonStatus =
  | "draft"
  | "active"
  | "paused"
  | "waiting"
  | "completed"
  | "archived"
  | "abandoned";

export type SeasonCategoryId =
  | "money_finance"
  | "education_learning"
  | "business_career"
  | "personal_development"
  | "life_events"
  | "wellbeing_relationships"
  | "custom";

export type MilestoneStatus = "active" | "completed";

export type ActivityStatus = "todo" | "done" | "paused" | "waiting" | "cancelled";

export type ActivityPriority = "low" | "normal" | "high";

export type ActivityOutcomeValue = "done" | "couldnt" | "done_differently" | "partial";

export interface SeasonCategory {
  id: SeasonCategoryId;
  name: string;
  icon: LucideIcon;
}

/**
 * The six Template Library categories (single source of truth for
 * names there) plus Custom. Season categories and template categories
 * share ids so a Season created from a template keeps its category.
 */
export const seasonCategories: SeasonCategory[] = [
  { id: "money_finance", name: "Money & Finance", icon: Banknote },
  { id: "education_learning", name: "Education & Learning", icon: GraduationCap },
  { id: "business_career", name: "Business & Career", icon: Briefcase },
  { id: "personal_development", name: "Personal Development", icon: Sparkle },
  { id: "life_events", name: "Life Events & Experiences", icon: Plane },
  { id: "wellbeing_relationships", name: "Wellbeing & Relationships", icon: HeartPulse },
  { id: "custom", name: "Custom", icon: Activity },
];

const categoryById = new Map(seasonCategories.map((category) => [category.id, category]));

export function getSeasonCategory(id: SeasonCategoryId): SeasonCategory {
  return categoryById.get(id) ?? categoryById.get("custom")!;
}

/**
 * Template Library categories share their ids with Season categories
 * (minus "custom", which templates never use). Typed identity mapping
 * so a Season created from a template keeps the template's category.
 */
export function seasonCategoryMeta(
  templateCategoryId: "money_finance" | "education_learning" | "business_career" | "personal_development" | "life_events" | "wellbeing_relationships"
): SeasonCategoryId {
  return templateCategoryId;
}

/* ── Data shapes (mirrors of the database rows) ─────────────────────── */

export interface Season {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  outcome: string | null;
  category: SeasonCategoryId;
  customCategory: string | null;
  startDate: string;
  targetDate: string | null;
  reviewDate: string | null;
  status: SeasonStatus;
  templateId: string | null;
  templateSelectionId: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SeasonMilestone {
  id: string;
  seasonId: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  position: number;
  status: MilestoneStatus;
  completedAt: string | null;
}

export interface SeasonActivity {
  id: string;
  seasonId: string;
  milestoneId: string | null;
  parentActivityId: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  position: number;
  completedAt: string | null;
}

export interface ActivityOutcome {
  id: string;
  activityId: string;
  outcome: ActivityOutcomeValue;
  note: string | null;
  achieved: string | null;
  remaining: string | null;
  sceneDate: string;
  recordedAt: string;
}

export interface ActivityWaitingOn {
  id: string;
  activityId: string;
  reason: string;
  involved: string | null;
  expectedFollowUp: string | null;
  status: "waiting" | "resolved";
}

export interface SeasonChange {
  id: string;
  seasonId: string;
  kind: "plot_twist" | "adjustment";
  summary: string;
  adjustments: Record<string, unknown>;
  createdAt: string;
}

export type TimelineEventType =
  | "season_created"
  | "milestone_completed"
  | "activity_completed"
  | "partial_progress"
  | "season_paused"
  | "season_resumed"
  | "season_completed"
  | "season_reopened"
  | "season_abandoned"
  | "plan_adjusted"
  | "weekly_review_saved";

export interface TimelineEvent {
  id: string;
  seasonId: string | null;
  eventType: TimelineEventType;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface DailyScene {
  sceneDate: string;
  focus: string | null;
  reflection: string | null;
}

export interface WeeklyReview {
  id: string;
  weekStart: string;
  learned: string | null;
  focusNext: string | null;
  updatedAt: string;
}

/** Saved Stage 06 selection awaiting conversion into a Season. */
export interface PendingTemplateSelection {
  id: string;
  templateId: string;
  templateName: string;
  planName: string;
  createdAt: string;
}
