/**
 * Immersive world types (Stage 09).
 *
 * The world layer turns REAL planning records into a place: the active
 * Season becomes a journey with a path, milestones become destinations
 * and open activities become objects along the way. Nothing here is a
 * second source of truth — every field mirrors the existing Season
 * engine types (`@/features/seasons/types`) and every object position
 * is derived, never invented progress.
 *
 * All shapes are plain serialisable data so they can cross the
 * server → client boundary as props (RLS-scoped server service →
 * React client world).
 */

import type { SeasonCategoryId, SeasonStatus } from "@/features/seasons/types";

/* ── Data side (what the server hands over) ─────────────────────────── */

export interface WorldSeason {
  id: string;
  title: string;
  outcome: string | null;
  category: SeasonCategoryId;
  customCategory: string | null;
  status: SeasonStatus;
  startDate: string;
  targetDate: string | null;
}

/** Milestone as the world sees it — full real record, world adds nothing. */
export interface WorldMilestone {
  id: string;
  seasonId: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  position: number;
  status: "active" | "completed";
  completedAt: string | null;
}

/**
 * An activity that exists as an object in the world. Only OPEN
 * activities appear (todo or waiting) — the world is the present and
 * the road ahead, while the past lives in the Timeline of Proof.
 */
export interface WorldActivity {
  id: string;
  seasonId: string;
  milestoneId: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: "low" | "normal" | "high";
  status: "todo" | "waiting";
  /** Present only when status is "waiting" (from activity_waiting_on). */
  waitingReason: string | null;
  waitingInvolved: string | null;
  waitingFollowUp: string | null;
}

export interface WorldData {
  today: string;
  /** The primary (most recently updated) active Season, if any. */
  season: WorldSeason | null;
  /** Additional active Seasons beyond the primary (chip shows count). */
  extraActiveSeasonCount: number;
  milestones: WorldMilestone[];
  /** Open activities, capped for world clarity (see server service). */
  activities: WorldActivity[];
  completedMilestoneCount: number;
}

/* ── World side (what the mapping derives) ──────────────────────────── */

export type ActivityVisualState =
  | "waiting" // parked on an external dependency — resting, never failing
  | "overdue" // slipped past its date — calm warning, no shame
  | "today" // due today — the accent moment
  | "upcoming" // due later this journey
  | "someday"; // no date yet

export type MilestoneVisualState =
  | "reached" // completed — a place you have been
  | "next" // first not-yet-completed by position — the destination ahead
  | "ahead"; // later destinations

export interface PlacedMilestone extends WorldMilestone {
  visual: MilestoneVisualState;
  /** World coordinates (Y-up). `position` on the record stays the
   *  milestone's ordering — the world never overwrites real data. */
  worldPosition: [number, number, number];
}

export interface PlacedActivity extends WorldActivity {
  visual: ActivityVisualState;
  worldPosition: [number, number, number];
}

export type HereKind = "activity" | "milestone" | "summit" | "home";

export interface YouAreHere {
  kind: HereKind;
  /** Derived from real data only — the next open step, or honest rest. */
  worldPosition: [number, number, number];
  /** Short honest label (activity title, milestone title, or rest copy). */
  label: string;
  /** When kind is activity/milestone: the real record the marker points at. */
  targetId: string | null;
  targetType: "activity" | "milestone" | null;
}

export interface WorldLayout {
  hasSeason: boolean;
  milestones: PlacedMilestone[];
  activities: PlacedActivity[];
  youAreHere: YouAreHere | null;
  /** Polyline samples of the season path (start → beyond last milestone). */
  pathPoints: Array<[number, number, number]>;
  /** Where the journey begins (homestead ring). */
  homestead: [number, number, number];
  /** The Waiting Shore — calm water where parked activities rest. */
  waitingShore: [number, number, number];
}
