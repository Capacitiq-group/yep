import "server-only";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

/**
 * Session access for server components, route handlers and actions.
 *
 * Identity is ALWAYS derived from the verified session — never from
 * form fields, query parameters or anything the browser can forge.
 */

export interface SessionUser {
  id: string;
  email: string | null;
  emailConfirmed: boolean;
  displayNameFallback: string | null;
}

function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    email: user.email ?? null,
    emailConfirmed: Boolean(
      user.email_confirmed_at ?? user.confirmed_at ?? false
    ),
    displayNameFallback:
      (user.user_metadata?.display_name as string | undefined) ?? null,
  };
}

/**
 * Return the signed-in user, or null. Handles every failure the auth
 * service can produce (expired session, invalid token, network,
 * unconfigured deployment) by reporting "not signed in" — callers
 * decide what that means. Configuration errors surface loudly in the
 * server log for operators.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    // Supabase not configured: there are no sessions at all.
    console.error(
      "[session] Supabase unavailable:",
      error instanceof Error ? error.message : error
    );
    return null;
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return toSessionUser(data.user);
}

/**
 * Guard for protected pages: redirect to the login screen when there
 * is no verified session. The `next` parameter lets the login screen
 * return the user to where they were heading. The proxy performs the
 * same check optimistically; this is the authoritative layer.
 */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const target = nextPath
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";
    redirect(target);
  }
  return user;
}
