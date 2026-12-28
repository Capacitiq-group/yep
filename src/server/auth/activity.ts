import "server-only";

import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/**
 * Account activity logging (server-side).
 *
 * Events are coarse and user-scoped: they record THAT something
 * happened, never message content or credentials. The database enforces
 * the event whitelist and identity: the security-definer function
 * stamps the caller's auth.uid(), so a session can only ever log its
 * own activity (verified by supabase/tests/run-local-tests.mjs).
 *
 * Failures are swallowed deliberately: an analytics-grade log must
 * never break the user's actual operation. The server console keeps a
 * diagnostic record for operators.
 */

export type UserActivityEvent =
  | "email_verified"
  | "login"
  | "logout"
  | "profile_updated"
  | "password_reset_requested"
  | "password_changed"
  | "account_settings_changed";

export async function logUserActivity(
  userId: string,
  event: UserActivityEvent,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  try {
    const supabase = await createClient();
    // Metadata is validated to be a plain JSON-serialisable object by
    // the database constraint; cast through unknown because the wire
    // type is the generated Json union.
    const { error } = await supabase.rpc("log_user_activity", {
      p_event_type: event,
      p_metadata: metadata as unknown as Json,
    });
    if (error) {
      console.error(
        `[activity] failed to record "${event}" for user ${userId}: ${error.code} ${error.message}`
      );
    }
  } catch (error) {
    console.error(
      `[activity] unexpected failure recording "${event}" for user ${userId}:`,
      error instanceof Error ? error.message : error
    );
  }
}
