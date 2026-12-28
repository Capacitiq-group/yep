import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { envVars, getEnv } from "@/lib/env";
import { EnvVarMissingError } from "@/lib/errors";

/**
 * Supabase client for Server Components, Route Handlers and Server
 * Actions (anon key — RLS applies; the user's cookies carry the
 * session, so every query runs as the signed-in user).
 *
 * Session-refresh middleware arrives with the authentication stage; the
 * cookie write below is wrapped defensively until then.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    getEnv(envVars.supabaseUrl) && getEnv(envVars.supabaseAnonKey)
  );
}

export async function createClient() {
  const url = getEnv(envVars.supabaseUrl);
  const anonKey = getEnv(envVars.supabaseAnonKey);

  if (!url || !anonKey) {
    throw new EnvVarMissingError("Supabase (server client)", [
      envVars.supabaseUrl,
      envVars.supabaseAnonKey,
    ]);
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component without middleware refreshing
          // sessions yet — safe to ignore until the auth stage wires
          // the session-refresh middleware.
        }
      },
    },
  });
}
