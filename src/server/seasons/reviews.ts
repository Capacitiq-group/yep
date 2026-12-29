import "server-only";

import { err, ok, type Result } from "@/types";

import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type { SaveSceneInput, SaveWeeklyReviewInput } from "@/lib/validation/seasons";
import { recordTimelineEvent } from "@/server/seasons/timeline";
import { addDays, todayInTimeZone, weekStartOf } from "@/lib/utils/dates";

/**
 * Daily Scenes & Weekly Episode Reviews (Stage 07 §17, §22).
 *
 * Graceful consistency rules: nothing here is ever fabricated — stats
 * come from real outcome rows; an empty week produces an honest, calm
 * review; there are no streaks and no shame copy.
 */

/* ── Daily Scene ────────────────────────────────────────────────────── */

export interface SceneRow {
  sceneDate: string;
  focus: string | null;
  reflection: string | null;
}

export async function getScene(userId: string, sceneDate: string): Promise<SceneRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("daily_scenes")
    .select("scene_date, focus, reflection")
    .eq("user_id", userId)
    .eq("scene_date", sceneDate)
    .maybeSingle();
  if (error) {
    console.error(`[scene] read failed: ${error.message}`);
    return null;
  }
  const row = data as { scene_date: string; focus: string | null; reflection: string | null } | null;
  return row ? { sceneDate: row.scene_date, focus: row.focus, reflection: row.reflection } : null;
}

/** Save (upsert) today's focus / reflection. The date is server-derived. */
export async function saveScene(
  userId: string,
  input: SaveSceneInput,
  timezone?: string | null
): Promise<Result<SceneRow, string>> {
  const sceneDate = todayInTimeZone(timezone);
  const focus = input.focus && input.focus.length > 0 ? input.focus : null;
  const reflection = input.reflection && input.reflection.length > 0 ? input.reflection : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("daily_scenes")
    .upsert(
      { user_id: userId, scene_date: sceneDate, focus, reflection },
      { onConflict: "user_id,scene_date" }
    )
    .select("scene_date, focus, reflection")
    .single();

  if (error) {
    console.error(`[scene] upsert failed: ${error.message}`);
    return err("We couldn't save your Scene just now. Try again in a moment.");
  }
  const row = data as { scene_date: string; focus: string | null; reflection: string | null };
  return ok({ sceneDate: row.scene_date, focus: row.focus, reflection: row.reflection });
}

/* ── Honest weekly stats (§22 — derived from records, never invented) ── */

export interface WeekStats {
  weekStart: string;
  weekEnd: string;
  /** Activities completed (done or done differently) this week. */
  completed: Array<{ title: string; seasonTitle: string | null; outcome: "done" | "done_differently"; note: string | null }>;
  /** Couldn't records this week. */
  couldnt: Array<{ title: string; seasonTitle: string | null; note: string | null }>;
  /** Partial progress records this week. */
  partial: Array<{ title: string; seasonTitle: string | null; achieved: string | null; remaining: string | null }>;
  /** Waiting Room items started this week (still waiting or resolved). */
  waitingStarted: Array<{ title: string; reason: string; resolved: boolean }>;
  /** Plot Twists recorded this week. */
  plotTwists: Array<{ seasonTitle: string | null; summary: string }>;
  /** Milestones reached this week. */
  milestonesReached: Array<{ title: string; seasonTitle: string | null }>;
  /** Seasons completed this week. */
  seasonsCompleted: Array<{ title: string }>;
  /** Distinct Scenes (days) with recorded outcomes this week. */
  activeDays: number;
}

export async function getWeekStats(userId: string, weekStart: string): Promise<WeekStats> {
  const weekEnd = addDays(weekStart, 6);
  const empty: WeekStats = {
    weekStart,
    weekEnd,
    completed: [],
    couldnt: [],
    partial: [],
    waitingStarted: [],
    plotTwists: [],
    milestonesReached: [],
    seasonsCompleted: [],
    activeDays: 0,
  };

  const supabase = await createClient();

  const { data: outcomeRows, error } = await supabase
    .from("activity_outcomes")
    .select("id, activity_id, outcome, note, achieved, remaining, scene_date, recorded_at")
    .eq("user_id", userId)
    .gte("scene_date", weekStart)
    .lte("scene_date", weekEnd)
    .order("recorded_at", { ascending: false });

  if (error) {
    console.error(`[week] outcomes read failed: ${error.message}`);
    return empty;
  }

  type OutcomeRow = {
    id: string;
    activity_id: string;
    outcome: "done" | "couldnt" | "done_differently" | "partial";
    note: string | null;
    achieved: string | null;
    remaining: string | null;
    scene_date: string;
  };

  const outcomes = (outcomeRows ?? []) as unknown as OutcomeRow[];

  // Resolve activity titles + season links manually: an explicit second
  // read keeps attribution honest and avoids relying on PostgREST
  // embedding. Every read is RLS-scoped to the caller.
  const activityIds = [...new Set(outcomes.map((row) => row.activity_id))];
  const activityById = new Map<string, { title: string; season_id: string }>();
  if (activityIds.length > 0) {
    const { data: activityRows } = await supabase
      .from("season_activities")
      .select("id, title, season_id")
      .eq("user_id", userId)
      .in("id", activityIds);
    for (const row of (activityRows ?? []) as unknown as Array<{ id: string; title: string; season_id: string }>) {
      activityById.set(row.id, { title: row.title, season_id: row.season_id });
    }
  }

  const seasonIds = [...new Set(
    activityIds.map((id) => activityById.get(id)?.season_id).filter((id): id is string => Boolean(id))
  )];

  // Resolve season titles for honest attribution.
  const seasonTitles = new Map<string, string>();
  if (seasonIds.length > 0) {
    const { data: seasons } = await supabase
      .from("seasons")
      .select("id, title")
      .eq("user_id", userId)
      .in("id", seasonIds);
    for (const row of (seasons ?? []) as Array<{ id: string; title: string }>) {
      seasonTitles.set(row.id, row.title);
    }
  }

  const stats: WeekStats = { ...empty };
  const activeDays = new Set<string>();
  for (const row of outcomes) {
    const activity = activityById.get(row.activity_id);
    if (!activity) continue; // activity deleted; the outcome row is orphaned history
    const title = activity.title;
    const seasonTitle = seasonTitles.get(activity.season_id) ?? null;
    activeDays.add(row.scene_date);
    if (row.outcome === "done" || row.outcome === "done_differently") {
      stats.completed.push({
        title,
        seasonTitle,
        outcome: row.outcome,
        note: row.note,
      });
    } else if (row.outcome === "couldnt") {
      stats.couldnt.push({ title, seasonTitle, note: row.note });
    } else {
      stats.partial.push({ title, seasonTitle, achieved: row.achieved, remaining: row.remaining });
    }
  }
  stats.activeDays = activeDays.size;

  const { data: waitingRows } = await supabase
    .from("activity_waiting_on")
    .select("activity_id, reason, status, created_at")
    .eq("user_id", userId)
    .gte("created_at", `${weekStart}T00:00:00Z`)
    .lte("created_at", `${weekEnd}T23:59:59Z`);
  const waitingList = (waitingRows ?? []) as unknown as Array<{
    activity_id: string;
    reason: string;
    status: string;
  }>;
  const waitingActivityIds = [...new Set(waitingList.map((row) => row.activity_id))];
  const waitingTitles = new Map<string, string>();
  if (waitingActivityIds.length > 0) {
    const { data: rows } = await supabase
      .from("season_activities")
      .select("id, title")
      .eq("user_id", userId)
      .in("id", waitingActivityIds);
    for (const row of (rows ?? []) as Array<{ id: string; title: string }>) {
      waitingTitles.set(row.id, row.title);
    }
  }
  for (const row of waitingList) {
    const title = waitingTitles.get(row.activity_id);
    if (!title) continue;
    stats.waitingStarted.push({ title, reason: row.reason, resolved: row.status === "resolved" });
  }

  const { data: changeRows } = await supabase
    .from("season_changes")
    .select("season_id, summary, created_at")
    .eq("user_id", userId)
    .eq("kind", "plot_twist")
    .gte("created_at", `${weekStart}T00:00:00Z`)
    .lte("created_at", `${weekEnd}T23:59:59Z`);
  const changeList = (changeRows ?? []) as unknown as Array<{ season_id: string; summary: string }>;
  const changeSeasonIds = [...new Set(changeList.map((row) => row.season_id))];
  const changeTitles = new Map<string, string>();
  if (changeSeasonIds.length > 0) {
    const { data: rows } = await supabase
      .from("seasons")
      .select("id, title")
      .eq("user_id", userId)
      .in("id", changeSeasonIds);
    for (const row of (rows ?? []) as Array<{ id: string; title: string }>) {
      changeTitles.set(row.id, row.title);
    }
  }
  for (const row of changeList) {
    stats.plotTwists.push({ seasonTitle: changeTitles.get(row.season_id) ?? null, summary: row.summary });
  }

  const { data: milestoneRows } = await supabase
    .from("season_milestones")
    .select("season_id, title, completed_at")
    .eq("user_id", userId)
    .eq("status", "completed")
    .gte("completed_at", `${weekStart}T00:00:00Z`)
    .lte("completed_at", `${weekEnd}T23:59:59Z`);
  const milestoneList = (milestoneRows ?? []) as unknown as Array<{ season_id: string; title: string }>;
  const milestoneSeasonIds = [...new Set(milestoneList.map((row) => row.season_id))];
  const milestoneTitles = new Map<string, string>();
  if (milestoneSeasonIds.length > 0) {
    const { data: rows } = await supabase
      .from("seasons")
      .select("id, title")
      .eq("user_id", userId)
      .in("id", milestoneSeasonIds);
    for (const row of (rows ?? []) as Array<{ id: string; title: string }>) {
      milestoneTitles.set(row.id, row.title);
    }
  }
  for (const row of milestoneList) {
    stats.milestonesReached.push({ title: row.title, seasonTitle: milestoneTitles.get(row.season_id) ?? null });
  }

  const { data: seasonRows } = await supabase
    .from("seasons")
    .select("title, completed_at")
    .eq("user_id", userId)
    .eq("status", "completed")
    .gte("completed_at", `${weekStart}T00:00:00Z`)
    .lte("completed_at", `${weekEnd}T23:59:59Z`);
  for (const row of (seasonRows ?? []) as Array<{ title: string }>) {
    stats.seasonsCompleted.push({ title: row.title });
  }

  return stats;
}

/* ── Weekly Episode Review ──────────────────────────────────────────── */

export interface ReviewRow {
  id: string;
  weekStart: string;
  learned: string | null;
  focusNext: string | null;
  updatedAt: string;
}

export async function getWeeklyReview(userId: string, weekStart: string): Promise<ReviewRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weekly_reviews")
    .select("id, week_start, learned, focus_next, updated_at")
    .eq("user_id", userId)
    .eq("week_start", weekStart)
    .maybeSingle();
  if (error) {
    console.error(`[review] read failed: ${error.message}`);
    return null;
  }
  const row = data as { id: string; week_start: string; learned: string | null; focus_next: string | null; updated_at: string } | null;
  return row
    ? { id: row.id, weekStart: row.week_start, learned: row.learned, focusNext: row.focus_next, updatedAt: row.updated_at }
    : null;
}

export async function listRecentReviews(userId: string, limit = 8): Promise<ReviewRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weekly_reviews")
    .select("id, week_start, learned, focus_next, updated_at")
    .eq("user_id", userId)
    .order("week_start", { ascending: false })
    .limit(limit);
  if (error) {
    console.error(`[review] list failed: ${error.message}`);
    return [];
  }
  return ((data ?? []) as Array<{ id: string; week_start: string; learned: string | null; focus_next: string | null; updated_at: string }>).map(
    (row) => ({ id: row.id, weekStart: row.week_start, learned: row.learned, focusNext: row.focus_next, updatedAt: row.updated_at })
  );
}

/** Save (upsert) the review for one Episode. One row per week. */
export async function saveWeeklyReview(
  userId: string,
  input: SaveWeeklyReviewInput,
  timezone?: string | null
): Promise<Result<ReviewRow, string>> {
  // Guard: the reviewed week must be the current one (or a past one —
  // never a future week, which hasn't happened yet).
  const today = todayInTimeZone(timezone);
  const currentWeekStart = weekStartOf(today);
  if (input.weekStart > currentWeekStart) {
    return err("That week hasn't happened yet — reviews are written for weeks that have.");
  }

  const learned = input.learned && input.learned.length > 0 ? input.learned : null;
  const focusNext = input.focusNext && input.focusNext.length > 0 ? input.focusNext : null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weekly_reviews")
    .upsert(
      { user_id: userId, week_start: input.weekStart, learned, focus_next: focusNext },
      { onConflict: "user_id,week_start" }
    )
    .select("id, week_start, learned, focus_next, updated_at")
    .single();

  if (error) {
    console.error(`[review] upsert failed: ${error.message}`);
    return err("We couldn't save your review just now. Try again in a moment.");
  }

  // Only the FIRST save of a week becomes a story event (re-edits are
  // quiet updates, not new history). The check matches on the event's
  // recorded week — robust even when an older Episode is edited later.
  const row = data as { id: string; week_start: string; learned: string | null; focus_next: string | null; updated_at: string };
  const { data: existingEvents } = await supabase
    .from("timeline_events")
    .select("id, metadata")
    .eq("user_id", userId)
    .eq("event_type", "weekly_review_saved")
    .eq("metadata->>week_start", input.weekStart)
    .limit(1);
  const alreadyRecorded = (existingEvents ?? []).some(
    (event) => (event as { metadata: Record<string, unknown> }).metadata?.week_start === input.weekStart
  );
  if (!alreadyRecorded) {
    await recordTimelineEvent(userId, "weekly_review_saved", {
      metadata: { week_start: input.weekStart },
    });
  }

  return ok({ id: row.id, weekStart: row.week_start, learned: row.learned, focusNext: row.focus_next, updatedAt: row.updated_at });
}

export type { Json };
