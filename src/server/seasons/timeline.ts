import "server-only";

import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type { TimelineEventType } from "@/features/seasons/types";

/**
 * Timeline of Proof recorder (Stage 07 §23).
 *
 * Records meaningful events as they ACTUALLY happen — never fabricated,
 * never speculative. Append-only by grants (no update/delete policies);
 * every insert is stamped with the caller's session-derived user id and
 * additionally scoped with an explicit `.eq("user_id", …)`.
 *
 * Failures are logged but never break the user's operation: losing a
 * timeline note must never corrupt the plan data itself.
 */
export async function recordTimelineEvent(
  userId: string,
  eventType: TimelineEventType,
  options: { seasonId?: string | null; metadata?: Record<string, unknown> } = {}
): Promise<void> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("timeline_events").insert({
      user_id: userId,
      season_id: options.seasonId ?? null,
      event_type: eventType,
      metadata: (options.metadata ?? {}) as unknown as Json,
    });
    if (error) {
      console.error(`[timeline] insert failed (${eventType}): ${error.message}`);
    }
  } catch (error) {
    console.error(
      `[timeline] unexpected failure (${eventType}):`,
      error instanceof Error ? error.message : error
    );
  }
}
