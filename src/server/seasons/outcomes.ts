import "server-only";

import { err, ok, type Result } from "@/types";

import { outcomeMeta } from "@/features/seasons/lifecycle";
import type { ActivityOutcomeValue } from "@/features/seasons/types";
import { createClient } from "@/lib/supabase/server";
import type { RecordOutcomeInput, DetourInput, MarkWaitingInput } from "@/lib/validation/seasons";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { recordTimelineEvent } from "@/server/seasons/timeline";
import { todayInTimeZone } from "@/lib/utils/dates";

/**
 * Activity outcomes, Detour and the Waiting Room (Stage 07 §18/§20/§21).
 *
 * Honest recording rules:
 *  - No outcome is ever written automatically; opening an activity
 *    changes nothing.
 *  - `done` and `done_differently` close the activity (completed_at).
 *  - `couldn't` and `partial` keep it open — real information, zero
 *    shame, optional reschedule.
 *  - Every outcome row is append-only (no update/delete grants in the
 *    database; services never rewrite history).
 */

interface ActivityContext {
  id: string;
  seasonId: string;
  title: string;
  status: "todo" | "done" | "paused" | "waiting" | "cancelled";
}

async function loadOwnedActivity(
  userId: string,
  activityId: string
): Promise<ActivityContext | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("season_activities")
    .select("id, season_id, title, status")
    .eq("user_id", userId)
    .eq("id", activityId)
    .maybeSingle();
  return (data as ActivityContext | null) ?? null;
}

/* ── Completion outcomes (§18) ──────────────────────────────────────── */

export async function recordOutcome(
  userId: string,
  input: RecordOutcomeInput,
  timezone?: string | null
): Promise<Result<true, string>> {
  const activity = await loadOwnedActivity(userId, input.activityId);
  if (!activity) return err("That activity doesn't exist.");
  if (activity.status === "cancelled") {
    return err("This activity was dropped — reopen it first if you want to record progress.");
  }

  const meta = outcomeMeta[input.outcome];
  const supabase = await createClient();
  const sceneDate = todayInTimeZone(timezone);

  const { error: outcomeError } = await supabase.from("activity_outcomes").insert({
    activity_id: activity.id,
    user_id: userId,
    outcome: input.outcome,
    note: input.note && input.note.length > 0 ? input.note : null,
    achieved: input.achieved && input.achieved.length > 0 ? input.achieved : null,
    remaining: input.remaining && input.remaining.length > 0 ? input.remaining : null,
    scene_date: sceneDate,
  });
  if (outcomeError) {
    console.error(`[outcomes] insert failed: ${outcomeError.message}`);
    return err("We couldn't record that outcome just now. Try again in a moment.");
  }

  const closes = meta.closesActivity;
  const patch: Partial<TablesUpdate<"season_activities">> = { status: closes ? "done" : "todo" };
  if (closes) patch.completed_at = new Date().toISOString();
  if (!closes && input.newDueDate) patch.due_date = input.newDueDate;
  if (activity.status === "waiting" && closes) {
    // Completing something that was waiting resolves the dependency.
    await supabase
      .from("activity_waiting_on")
      .update({ status: "resolved" })
      .eq("user_id", userId)
      .eq("activity_id", activity.id)
      .eq("status", "waiting");
  }

  const { error: updateError } = await supabase
    .from("season_activities")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", activity.id);
  if (updateError) {
    console.error(`[outcomes] activity update failed: ${updateError.message}`);
    return err("The outcome is saved, but the activity status didn't update. Try again.");
  }

  if (input.outcome === "done" || input.outcome === "done_differently") {
    await recordTimelineEvent(userId, "activity_completed", {
      seasonId: activity.seasonId,
      metadata: {
        activity_title: activity.title,
        outcome: input.outcome,
        note: input.note && input.note.length > 0 ? input.note : null,
      },
    });
  } else if (input.outcome === "partial") {
    await recordTimelineEvent(userId, "partial_progress", {
      seasonId: activity.seasonId,
      metadata: {
        activity_title: activity.title,
        achieved: input.achieved && input.achieved.length > 0 ? input.achieved : null,
        remaining: input.remaining && input.remaining.length > 0 ? input.remaining : null,
      },
    });
  }

  return ok(true);
}

/* ── Detour (§20) — a smaller, shame-free next step ─────────────────── */

export async function detourActivity(
  userId: string,
  input: DetourInput
): Promise<Result<string, string>> {
  const activity = await loadOwnedActivity(userId, input.activityId);
  if (!activity) return err("That activity doesn't exist.");
  if (activity.status === "done") {
    return err("This activity is already done — no detour needed.");
  }

  const supabase = await createClient();

  // The smaller step goes to the top of the same bucket, due today
  // unless the user picks otherwise.
  let position = 0;
  {
    let query = supabase
      .from("season_activities")
      .select("position")
      .eq("user_id", userId)
      .eq("season_id", activity.seasonId);
    const { data: parent } = await supabase
      .from("season_activities")
      .select("milestone_id")
      .eq("user_id", userId)
      .eq("id", activity.id)
      .maybeSingle();
    const milestoneId = (parent as { milestone_id: string | null } | null)?.milestone_id ?? null;
    query = milestoneId === null ? query.is("milestone_id", null) : query.eq("milestone_id", milestoneId);
    const { data } = await query.order("position", { ascending: false }).limit(1);
    position = ((data as Array<{ position: number }> | null)?.[0]?.position ?? -1) + 1;
  }

  const { data: created, error } = await supabase
    .from("season_activities")
    .insert({
      season_id: activity.seasonId,
      parent_activity_id: activity.id,
      user_id: userId,
      title: input.title,
      due_date: input.dueDate && input.dueDate.length > 0 ? input.dueDate : null,
      position,
    })
    .select("id")
    .single();

  if (error) {
    console.error(`[detour] insert failed: ${error.message}`);
    return err("We couldn't create the smaller step just now. Try again in a moment.");
  }

  // The original stays open — the Detour sits beside it, not instead of
  // it, so nothing is lost.
  return ok((created as { id: string }).id);
}

/* ── Waiting Room (§21) ─────────────────────────────────────────────── */

export async function markWaiting(
  userId: string,
  input: MarkWaitingInput
): Promise<Result<true, string>> {
  const activity = await loadOwnedActivity(userId, input.activityId);
  if (!activity) return err("That activity doesn't exist.");
  if (activity.status === "done" || activity.status === "cancelled") {
    return err("Closed activities don't need the Waiting Room.");
  }

  const supabase = await createClient();

  // One active waiting record per activity (partial unique index): if
  // one exists, replace its details instead of inserting.
  const { data: existing } = await supabase
    .from("activity_waiting_on")
    .select("id")
    .eq("user_id", userId)
    .eq("activity_id", activity.id)
    .eq("status", "waiting")
    .maybeSingle();

  const payload = {
    reason: input.reason,
    involved: input.involved && input.involved.length > 0 ? input.involved : null,
    expected_follow_up: input.expectedFollowUp && input.expectedFollowUp.length > 0 ? input.expectedFollowUp : null,
  };

  if (existing) {
    const { error } = await supabase
      .from("activity_waiting_on")
      .update(payload)
      .eq("user_id", userId)
      .eq("id", (existing as { id: string }).id);
    if (error) {
      console.error(`[waiting] update failed: ${error.message}`);
      return err("We couldn't update the Waiting Room just now. Try again in a moment.");
    }
  } else {
    const { error } = await supabase.from("activity_waiting_on").insert({
      activity_id: activity.id,
      user_id: userId,
      ...payload,
    });
    if (error) {
      console.error(`[waiting] insert failed: ${error.message}`);
      return err("We couldn't add that to the Waiting Room just now. Try again in a moment.");
    }
  }

  const { error: statusError } = await supabase
    .from("season_activities")
    .update({ status: "waiting" })
    .eq("user_id", userId)
    .eq("id", activity.id);
  if (statusError) {
    console.error(`[waiting] status update failed: ${statusError.message}`);
    return err("The waiting note is saved, but the activity status didn't update. Try again.");
  }

  return ok(true);
}

/** The dependency resolved (or the user decided to move without it). */
export async function resolveWaiting(userId: string, activityId: string): Promise<Result<true, string>> {
  const activity = await loadOwnedActivity(userId, activityId);
  if (!activity) return err("That activity doesn't exist.");

  const supabase = await createClient();
  const { error: waitingError } = await supabase
    .from("activity_waiting_on")
    .update({ status: "resolved" })
    .eq("user_id", userId)
    .eq("activity_id", activity.id)
    .eq("status", "waiting");
  const { error: statusError } = await supabase
    .from("season_activities")
    .update({ status: "todo" })
    .eq("user_id", userId)
    .eq("id", activity.id);

  if (waitingError || statusError) {
    console.error(`[waiting] resolve failed: ${waitingError?.message ?? ""} ${statusError?.message ?? ""}`);
    return err("We couldn't resolve that waiting item just now. Try again in a moment.");
  }
  return ok(true);
}

/** All active Waiting Room records for the user, with activity titles. */
export async function listWaitingRoom(userId: string): Promise<
  Array<{
    id: string;
    activityId: string;
    activityTitle: string;
    seasonId: string;
    reason: string;
    involved: string | null;
    expectedFollowUp: string | null;
  }>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activity_waiting_on")
    .select("id, activity_id, reason, involved, expected_follow_up")
    .eq("user_id", userId)
    .eq("status", "waiting")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error(`[waiting] list failed: ${error.message}`);
    return [];
  }

  const rows = (data ?? []) as Array<{
    id: string;
    activity_id: string;
    reason: string;
    involved: string | null;
    expected_follow_up: string | null;
  }>;
  if (rows.length === 0) return [];

  // Activity titles resolved in a second RLS-scoped read.
  const { data: activities } = await supabase
    .from("season_activities")
    .select("id, title, season_id")
    .eq("user_id", userId)
    .in("id", [...new Set(rows.map((row) => row.activity_id))]);
  const byId = new Map(
    ((activities ?? []) as Array<{ id: string; title: string; season_id: string }>).map((a) => [a.id, a])
  );

  return rows
    .filter((row) => byId.has(row.activity_id))
    .map((row) => {
      const activity = byId.get(row.activity_id)!;
      return {
        id: row.id,
        activityId: row.activity_id,
        activityTitle: activity.title,
        seasonId: activity.season_id,
        reason: row.reason,
        involved: row.involved,
        expectedFollowUp: row.expected_follow_up,
      };
    });
}

export type { ActivityOutcomeValue };
