import "server-only";

import type { InsightInput } from "@/features/insights/compute";
import { createClient } from "@/lib/supabase/server";

/** The one data boundary for Insights. A Stage 10 local store replaces this file only. */
export async function readInsightData(userId: string) {
  const db = await createClient();
  async function all<T>(table: string, columns: string): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += 1000) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (db as any).from(table).select(columns).eq("user_id", userId).order("id").range(from, from + 999);
      // A failed read must not look like "no progress".
      if (error) throw new Error(`insights read failed (${table}): ${error.message}`);
      rows.push(...(data as T[]));
      if (data.length < 1000) return rows;
    }
  }
  const [seasons, activities, outcomes, milestones, waiting, changes, reviews] = await Promise.all([
    all<InsightInput["seasons"][number]>("seasons", "id,title,status"),
    all<InsightInput["activities"][number]>("season_activities", "id,season_id,title"),
    all<InsightInput["outcomes"][number]>("activity_outcomes", "activity_id,outcome,scene_date"),
    all<InsightInput["milestones"][number]>("season_milestones", "season_id,status"),
    all<InsightInput["waiting"][number]>("activity_waiting_on", "activity_id"),
    all<InsightInput["changes"][number]>("season_changes", "adjustments"),
    all<{ week_start: string; learned: string | null; focus_next: string | null }>("weekly_reviews", "week_start,learned,focus_next"),
  ]);
  return { seasons, activities, outcomes, milestones, waiting, changes, reviews };
}
