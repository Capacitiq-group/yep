import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { TimelineEvent, TimelineEventType } from "@/features/seasons/types";

/**
 * Timeline of Proof reader (Stage 07 §23).
 *
 * Serves the user's own events, newest first, in pages. Rows are
 * user-private by RLS and additionally scoped by an explicit user_id
 * filter; metadata carries honest display copy (titles, outcome notes,
 * week ranges) captured at the moment each event happened.
 */
export interface TimelinePage {
  events: TimelineEvent[];
  /** Total matching events (for pagination honesty). */
  total: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

export async function listTimeline(
  userId: string,
  page = 1,
  pageSize = 30
): Promise<TimelinePage> {
  const supabase = await createClient();
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(100, Math.max(5, Math.floor(pageSize)));
  const from = (safePage - 1) * safeSize;

  const { data, error, count } = await supabase
    .from("timeline_events")
    .select("id, season_id, event_type, metadata, occurred_at", { count: "exact" })
    .eq("user_id", userId)
    .order("occurred_at", { ascending: false })
    .range(from, from + safeSize - 1);

  if (error) {
    console.error(`[story] timeline read failed: ${error.message}`);
    return { events: [], total: 0, page: safePage, pageSize: safeSize, hasNextPage: false };
  }

  const events = ((data ?? []) as unknown as Array<Record<string, unknown>>).map((row) => ({
    id: row.id as string,
    seasonId: (row.season_id as string | null) ?? null,
    eventType: row.event_type as TimelineEventType,
    metadata: (row.metadata ?? {}) as Record<string, unknown>,
    occurredAt: row.occurred_at as string,
  }));

  const total = count ?? events.length;
  return {
    events,
    total,
    page: safePage,
    pageSize: safeSize,
    hasNextPage: from + events.length < total,
  };
}
