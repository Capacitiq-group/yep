import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  WorldActivity,
  WorldData,
  WorldMilestone,
  WorldSeason,
} from "@/features/world/types";
import { todayInTimeZone } from "@/lib/utils/dates";

/**
 * World data service (Stage 09).
 *
 * One RLS-scoped read set that hands the immersive Now Playing world
 * exactly what it needs — and nothing else. The world is a view of the
 * SAME records the rest of Yep uses; there is no 3D-only store, no
 * sample data and no way for this module to show progress the records
 * don't contain.
 *
 * Security posture (identical to every other server module): identity
 * arrives from the verified session via the caller; every query is
 * scoped with `.eq("user_id", userId)` on top of RLS.
 *
 * Caps keep the world readable and cheap to render: one primary Season
 * (the most recently updated active one), all of its milestones, and a
 * bounded set of open activities. Overflow is honest — the overlay
 * points to the Season page for the full picture rather than pretending
 * everything is on the ground.
 */

/** Open activities rendered as world objects (hard clarity cap). */
export const WORLD_ACTIVITY_CAP = 20;
/** Waiting Room entries rendered at the shore (matches Now Playing). */
export const WORLD_WAITING_CAP = 6;

function toWorldSeason(row: Record<string, unknown>): WorldSeason {
  return {
    id: row.id as string,
    title: row.title as string,
    outcome: (row.outcome as string | null) ?? null,
    category: (row.category as WorldSeason["category"]) ?? "custom",
    customCategory: (row.custom_category as string | null) ?? null,
    status: (row.status as WorldSeason["status"]) ?? "active",
    startDate: row.start_date as string,
    targetDate: (row.target_date as string | null) ?? null,
  };
}

function toWorldMilestone(row: Record<string, unknown>): WorldMilestone {
  return {
    id: row.id as string,
    seasonId: row.season_id as string,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    targetDate: (row.target_date as string | null) ?? null,
    position: (row.position as number) ?? 0,
    status: (row.status as WorldMilestone["status"]) ?? "active",
    completedAt: (row.completed_at as string | null) ?? null,
  };
}

export async function getWorldData(
  userId: string,
  timezone: string | null | undefined
): Promise<WorldData> {
  const today = todayInTimeZone(timezone);
  const supabase = await createClient();

  // The primary active Season — most recently updated first. Two rows
  // fetched so the chip can honestly say "+1 more" when one exists.
  const { data: seasonRows } = await supabase
    .from("seasons")
    .select("id, user_id, title, description, outcome, category, custom_category, start_date, target_date, review_date, status, template_id, template_selection_id, completed_at, created_at, updated_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(2);

  const seasons = ((seasonRows ?? []) as unknown as Array<Record<string, unknown>>).map(toWorldSeason);
  const primary = seasons[0] ?? null;

  if (!primary) {
    return {
      today,
      season: null,
      extraActiveSeasonCount: 0,
      milestones: [],
      activities: [],
      completedMilestoneCount: 0,
    };
  }

  const { data: milestoneRows } = await supabase
    .from("season_milestones")
    .select("*")
    .eq("user_id", userId)
    .eq("season_id", primary.id)
    .order("position", { ascending: true });

  const milestones = ((milestoneRows ?? []) as unknown as Array<Record<string, unknown>>).map(
    toWorldMilestone
  );

  // Open activities of the primary Season (todo + waiting), due-date
  // first so the world's nearest objects are the nearest steps.
  const { data: activityRows } = await supabase
    .from("season_activities")
    .select("*")
    .eq("user_id", userId)
    .eq("season_id", primary.id)
    .in("status", ["todo", "waiting"])
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(WORLD_ACTIVITY_CAP + WORLD_WAITING_CAP);

  const rows = ((activityRows ?? []) as unknown as Array<Record<string, unknown>>);

  const todoRows = rows.filter((row) => row.status === "todo").slice(0, WORLD_ACTIVITY_CAP);
  const waitingRows = rows.filter((row) => row.status === "waiting").slice(0, WORLD_WAITING_CAP);
  const selectedRows = [...todoRows, ...waitingRows];
  const selectedIds = new Set(selectedRows.map((row) => row.id as string));

  // Active Waiting Room records for the selected waiting activities.
  const waitingById = new Map<string, { reason: string; involved: string | null; expectedFollowUp: string | null }>();
  if (waitingRows.length > 0) {
    const { data: waitingRecords } = await supabase
      .from("activity_waiting_on")
      .select("activity_id, reason, involved, expected_follow_up")
      .eq("user_id", userId)
      .eq("status", "waiting")
      .in("activity_id", [...selectedIds]);
    for (const record of ((waitingRecords ?? []) as unknown as Array<{
      activity_id: string;
      reason: string;
      involved: string | null;
      expected_follow_up: string | null;
    }>)) {
      if (!waitingById.has(record.activity_id)) {
        waitingById.set(record.activity_id, {
          reason: record.reason,
          involved: record.involved,
          expectedFollowUp: record.expected_follow_up,
        });
      }
    }
  }

  const activities: WorldActivity[] = selectedRows.map((row) => {
    const waiting = waitingById.get(row.id as string) ?? null;
    return {
      id: row.id as string,
      seasonId: row.season_id as string,
      milestoneId: (row.milestone_id as string | null) ?? null,
      title: row.title as string,
      description: (row.description as string | null) ?? null,
      dueDate: (row.due_date as string | null) ?? null,
      priority: (row.priority as WorldActivity["priority"]) ?? "normal",
      status: (row.status as "todo" | "waiting") ?? "todo",
      waitingReason: waiting?.reason ?? null,
      waitingInvolved: waiting?.involved ?? null,
      waitingFollowUp: waiting?.expectedFollowUp ?? null,
    };
  });

  return {
    today,
    season: primary,
    extraActiveSeasonCount: Math.max(0, seasons.length - 1),
    milestones,
    activities,
    completedMilestoneCount: milestones.filter((m) => m.status === "completed").length,
  };
}
