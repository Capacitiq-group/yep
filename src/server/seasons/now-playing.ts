import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Season, SeasonActivity, DailyScene } from "@/features/seasons/types";
import { addDays, todayInTimeZone, weekStartOf } from "@/lib/utils/dates";

/**
 * Now Playing aggregation (Stage 07 §16).
 *
 * Answers the five daily questions from REAL records only — what am I
 * working towards, what matters today, what can I realistically do,
 * what progress have I made, what's waiting — while deliberately
 * capping every list. Clarity beats completeness; the Season page holds
 * the full picture.
 */

export interface NowPlayingData {
  today: string;
  weekStart: string;
  activeSeasons: Season[];
  /** Milestones of the active seasons (for activity selects). */
  milestones: Array<{ id: string; title: string; seasonId: string }>;
  /** Open activities due today (never more than 8). */
  todays: SeasonActivity[];
  /** Open activities due within the next 7 days (never more than 5). */
  upcoming: SeasonActivity[];
  /** Open, overdue activities — presented calmly, never as failures. */
  overdue: SeasonActivity[];
  /** Waiting Room entries for open activities (never more than 5). */
  waiting: Array<{ activity: SeasonActivity; reason: string; involved: string | null; expectedFollowUp: string | null }>;
  /** Recently closed activities (never more than 5). */
  recentlyCompleted: Array<{ activity: SeasonActivity; outcomeLabel: string }>;
  /** The latest outcome row per recently completed activity, if any. */
  recentOutcomeNotes: Map<string, string | null>;
  scene: DailyScene | null;
  gentle: {
    activitiesCompletedThisWeek: number;
    milestonesReachedAllTime: number;
    activeSeasonCount: number;
    returnedDaysThisWeek: number;
    resumedThisWeek: number;
    pausedResumedEver: number;
  };
}

/** Priority ordering: high → normal → low, then due date. */
function priorityRank(priority: string): number {
  return priority === "high" ? 0 : priority === "normal" ? 1 : 2;
}

function seasonFromRow(row: Record<string, unknown>): Season {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    outcome: (row.outcome as string | null) ?? null,
    category: (row.category as Season["category"]) ?? "custom",
    customCategory: (row.custom_category as string | null) ?? null,
    startDate: row.start_date as string,
    targetDate: (row.target_date as string | null) ?? null,
    reviewDate: (row.review_date as string | null) ?? null,
    status: (row.status as Season["status"]) ?? "active",
    templateId: (row.template_id as string | null) ?? null,
    templateSelectionId: (row.template_selection_id as string | null) ?? null,
    completedAt: (row.completed_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}


function activityFromRow(
  row: Record<string, unknown>,
  status: "todo" | "done" | "waiting" = "todo"
): SeasonActivity {
  return {
    id: row.id as string,
    seasonId: row.season_id as string,
    milestoneId: (row.milestone_id as string | null) ?? null,
    parentActivityId: (row.parent_activity_id as string | null) ?? null,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    dueDate: (row.due_date as string | null) ?? null,
    estimatedMinutes: (row.estimated_minutes as number | null) ?? null,
    priority: (row.priority as "low" | "normal" | "high") ?? "normal",
    status,
    position: (row.position as number) ?? 0,
    completedAt: (row.completed_at as string | null) ?? null,
  };
}

function sortForAction(activities: SeasonActivity[]): SeasonActivity[] {
  return [...activities].sort((a, b) => {
    const aDue = a.dueDate ?? "9999-12-31";
    const bDue = b.dueDate ?? "9999-12-31";
    if (aDue !== bDue) return aDue < bDue ? -1 : 1;
    const rank = priorityRank(a.priority) - priorityRank(b.priority);
    if (rank !== 0) return rank;
    return a.position - b.position;
  });
}

export async function getNowPlayingData(
  userId: string,
  timezone: string | null | undefined
): Promise<NowPlayingData> {
  const today = todayInTimeZone(timezone);
  const weekStart = weekStartOf(today);
  const weekEndDate = addDays(today, 7);
  const weekStartDate = weekStart;

  const supabase = await createClient();

  const { data: activeRows } = await supabase
    .from("seasons")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(3);

  const activeSeasons = ((activeRows ?? []) as unknown as Array<Record<string, unknown>>).map(
    (row) => seasonFromRow(row)
  );
  const activeIds = activeSeasons.map((season) => season.id);

  let milestones: Array<{ id: string; title: string; seasonId: string }> = [];
  if (activeIds.length > 0) {
    const { data: milestoneRows } = await supabase
      .from("season_milestones")
      .select("id, title, season_id")
      .eq("user_id", userId)
      .in("season_id", activeIds)
      .order("position", { ascending: true });
    milestones = ((milestoneRows ?? []) as unknown as Array<Record<string, unknown>>).map((row) => ({
      id: row.id as string,
      title: row.title as string,
      seasonId: row.season_id as string,
    }));
  }

  const { data: openRows } = await supabase
    .from("season_activities")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "todo")
    .not("due_date", "is", null)
    .gte("due_date", weekStartDate)
    .lte("due_date", addDays(today, 30))
    .order("due_date", { ascending: true })
    .limit(200);

  const openActivities = ((openRows ?? []) as unknown as Array<Record<string, unknown>>).map(
    (row) => activityFromRow(row, "todo")
  );

  const todays = sortForAction(openActivities.filter((a) => a.dueDate === today)).slice(0, 8);
  const overdue = sortForAction(
    openActivities.filter((a) => a.dueDate !== null && a.dueDate < today)
  ).slice(0, 5);
  const upcoming = sortForAction(
    openActivities.filter((a) => a.dueDate !== null && a.dueDate > today && a.dueDate <= weekEndDate)
  ).slice(0, 5);

  // Waiting Room: open activities with an active waiting record. Two
  // explicit RLS-scoped reads instead of PostgREST embedding.
  const { data: waitingRows } = await supabase
    .from("activity_waiting_on")
    .select("activity_id, reason, involved, expected_follow_up")
    .eq("user_id", userId)
    .eq("status", "waiting")
    .order("created_at", { ascending: false })
    .limit(5);

  const waitingList = ((waitingRows ?? []) as unknown as Array<{
    activity_id: string;
    reason: string;
    involved: string | null;
    expected_follow_up: string | null;
  }>);
  const waitingActivityIds = [...new Set(waitingList.map((row) => row.activity_id))];
  const waitingActivities = new Map<string, SeasonActivity>();
  if (waitingActivityIds.length > 0) {
    const { data: activityRows } = await supabase
      .from("season_activities")
      .select("*")
      .eq("user_id", userId)
      .in("id", waitingActivityIds);
    for (const row of ((activityRows ?? []) as unknown as Array<Record<string, unknown>>)) {
      const activity = activityFromRow(row, "waiting");
      waitingActivities.set(activity.id, activity);
    }
  }

  const waiting = waitingList
    .filter((row) => waitingActivities.has(row.activity_id))
    .map((row) => ({
      activity: waitingActivities.get(row.activity_id)!,
      reason: row.reason,
      involved: row.involved,
      expectedFollowUp: row.expected_follow_up,
    }));

  const { data: doneRows } = await supabase
    .from("season_activities")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "done")
    .order("completed_at", { ascending: false })
    .limit(5);

  const recentlyCompleted = ((doneRows ?? []) as unknown as Array<Record<string, unknown>>).map(
    (row) => ({
      activity: activityFromRow(row, "done"),
      outcomeLabel: "Done",
    })
  );

  // Honest outcome labels for the recently completed list.
  const recentOutcomeNotes = new Map<string, string | null>();
  const doneIds = recentlyCompleted.map((entry) => entry.activity.id);
  if (doneIds.length > 0) {
    const { data: outcomeRows } = await supabase
      .from("activity_outcomes")
      .select("activity_id, outcome, note, recorded_at")
      .eq("user_id", userId)
      .in("activity_id", doneIds)
      .order("recorded_at", { ascending: false });
    const firstOutcome = new Map<string, { outcome: string; note: string | null }>();
    for (const row of (outcomeRows ?? []) as Array<{ activity_id: string; outcome: string; note: string | null }>) {
      if (!firstOutcome.has(row.activity_id)) firstOutcome.set(row.activity_id, { outcome: row.outcome, note: row.note });
    }
    for (const entry of recentlyCompleted) {
      const outcome = firstOutcome.get(entry.activity.id);
      if (outcome) {
        entry.outcomeLabel =
          outcome.outcome === "done_differently"
            ? "Done differently"
            : outcome.outcome === "partial"
              ? "Partial progress"
              : outcome.outcome === "couldnt"
                ? "Couldn't (reopened)"
                : "Done";
        recentOutcomeNotes.set(entry.activity.id, outcome.note);
      }
    }
  }

  const { data: sceneRow } = await supabase
    .from("daily_scenes")
    .select("scene_date, focus, reflection")
    .eq("user_id", userId)
    .eq("scene_date", today)
    .maybeSingle();
  const sceneRowTyped = sceneRow as { scene_date: string; focus: string | null; reflection: string | null } | null;

  // ── Graceful consistency indicators (§24) — real records only ─────
  const { count: completedThisWeek } = await supabase
    .from("activity_outcomes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("outcome", ["done", "done_differently"])
    .gte("scene_date", weekStartDate)
    .lte("scene_date", today);

  const { count: returnedDays } = await supabase
    .from("activity_outcomes")
    .select("scene_date", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("scene_date", weekStartDate)
    .lte("scene_date", today);

  const { count: milestonesAllTime } = await supabase
    .from("season_milestones")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed");

  const { count: resumedThisWeek } = await supabase
    .from("timeline_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("event_type", "season_resumed")
    .gte("occurred_at", `${weekStartDate}T00:00:00Z`)
    .lte("occurred_at", `${today}T23:59:59Z`);

  const { count: activeCount } = await supabase
    .from("seasons")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "active");

  return {
    today,
    weekStart,
    activeSeasons,
    milestones,
    todays,
    upcoming,
    overdue,
    waiting,
    recentlyCompleted,
    recentOutcomeNotes,
    scene: sceneRowTyped
      ? { sceneDate: sceneRowTyped.scene_date, focus: sceneRowTyped.focus, reflection: sceneRowTyped.reflection }
      : null,
    gentle: {
      activitiesCompletedThisWeek: completedThisWeek ?? 0,
      milestonesReachedAllTime: milestonesAllTime ?? 0,
      activeSeasonCount: activeCount ?? 0,
      returnedDaysThisWeek: returnedDays ?? 0,
      resumedThisWeek: resumedThisWeek ?? 0,
      pausedResumedEver: resumedThisWeek ?? 0,
    },
  };
}
