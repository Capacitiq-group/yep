import "server-only";

import { err, ok, type Result } from "@/types";

import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type { PlotTwistInput } from "@/lib/validation/seasons";
import { recordTimelineEvent } from "@/server/seasons/timeline";

/**
 * Plot Twist (Stage 07 §19).
 *
 * A Plot Twist is a meaningful change in circumstances. The system
 * NEVER rewrites a plan on its own: the user explains what changed,
 * reviews the affected activities, chooses keep / postpone / drop per
 * item, and confirms. Only the confirmed dispositions are applied, and
 * the whole event is preserved in `season_changes` plus a Timeline of
 * Proof entry — history is never destroyed by a change of direction.
 */
export async function recordPlotTwist(
  userId: string,
  input: PlotTwistInput
): Promise<Result<true, string>> {
  const supabase = await createClient();

  // Ownership check first: the season must belong to the caller.
  const { data: seasonRow } = await supabase
    .from("seasons")
    .select("id, title, status")
    .eq("user_id", userId)
    .eq("id", input.seasonId)
    .maybeSingle();
  const season = seasonRow as { id: string; title: string; status: string } | null;
  if (!season) return err("That Season doesn't exist.");
  if (season.status === "archived") {
    return err("Archived Seasons are filed away — unarchive it before adjusting the plan.");
  }

  // Apply only dispositions that genuinely belong to this user + season.
  const activityIds = input.dispositions.map((d) => d.activityId);
  let owned: Array<{ id: string; title: string }> = [];
  if (activityIds.length > 0) {
    const { data } = await supabase
      .from("season_activities")
      .select("id, title")
      .eq("user_id", userId)
      .eq("season_id", input.seasonId)
      .in("id", activityIds);
    owned = (data ?? []) as Array<{ id: string; title: string }>;
  }
  const ownedIds = new Set(owned.map((a) => a.id));

  const postponed: Array<{ id: string; title: string }> = [];
  const dropped: Array<{ id: string; title: string }> = [];
  const kept: Array<{ id: string; title: string }> = [];

  for (const disposition of input.dispositions) {
    if (!ownedIds.has(disposition.activityId)) continue;
    const activity = owned.find((a) => a.id === disposition.activityId)!;
    if (disposition.action === "keep") {
      kept.push(activity);
      continue;
    }
    if (disposition.action === "postpone") {
      const { error } = await supabase
        .from("season_activities")
        .update({ due_date: null })
        .eq("user_id", userId)
        .eq("id", disposition.activityId);
      if (error) {
        console.error(`[plot-twist] postpone failed: ${error.message}`);
        return err("We couldn't postpone one of the activities. Nothing else was changed — try again.");
      }
      postponed.push(activity);
    } else {
      const { error } = await supabase
        .from("season_activities")
        .update({ status: "cancelled" })
        .eq("user_id", userId)
        .eq("id", disposition.activityId);
      if (error) {
        console.error(`[plot-twist] drop failed: ${error.message}`);
        return err("We couldn't drop one of the activities. Nothing else was changed — try again.");
      }
      dropped.push(activity);
    }
  }

  const { error: changeError } = await supabase.from("season_changes").insert({
    season_id: input.seasonId,
    user_id: userId,
    kind: "plot_twist",
    summary: input.summary,
    adjustments: {
      kept: kept.map((a) => a.title),
      postponed: postponed.map((a) => a.title),
      dropped: dropped.map((a) => a.title),
    } as unknown as Json,
  });
  if (changeError) {
    console.error(`[plot-twist] change insert failed: ${changeError.message}`);
    return err("The plan was adjusted, but the change record didn't save. Try again.");
  }

  await recordTimelineEvent(userId, "plan_adjusted", {
    seasonId: input.seasonId,
    metadata: {
      season_title: season.title,
      plot_twist: input.summary,
      postponed: postponed.length,
      dropped: dropped.length,
      kept: kept.length,
    },
  });

  return ok(true);
}

/** Recent Plot Twists & adjustments across all of the user's Seasons. */
export async function listRecentSeasonChanges(
  userId: string,
  limit = 10
): Promise<
  Array<{
    id: string;
    seasonId: string;
    seasonTitle: string;
    kind: "plot_twist" | "adjustment";
    summary: string;
    createdAt: string;
  }>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("season_changes")
    .select("id, season_id, kind, summary, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error(`[plot-twist] list failed: ${error.message}`);
    return [];
  }

  const rows = (data ?? []) as unknown as Array<{
    id: string;
    season_id: string;
    kind: "plot_twist" | "adjustment";
    summary: string;
    created_at: string;
  }>;
  if (rows.length === 0) return [];

  // Season titles resolved in a second RLS-scoped read (explicit join
  // instead of PostgREST embedding).
  const { data: seasons } = await supabase
    .from("seasons")
    .select("id, title")
    .eq("user_id", userId)
    .in("id", [...new Set(rows.map((row) => row.season_id))]);
  const titles = new Map(
    ((seasons ?? []) as Array<{ id: string; title: string }>).map((season) => [season.id, season.title])
  );

  return rows.map((row) => ({
    id: row.id,
    seasonId: row.season_id,
    seasonTitle: titles.get(row.season_id) ?? "",
    kind: row.kind,
    summary: row.summary,
    createdAt: row.created_at,
  }));
}
