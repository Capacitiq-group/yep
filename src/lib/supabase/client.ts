import { createBrowserClient } from "@supabase/ssr";

import { envVars, getEnv } from "@/lib/env";
import { EnvVarMissingError } from "@/lib/errors";

/**
 * Supabase client for Browser Components (anon key, RLS applies).
 *
 * The client is created lazily on first call so the application builds
 * and renders without credentials; only actual database/auth usage
 * requires configuration.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    getEnv(envVars.supabaseUrl) && getEnv(envVars.supabaseAnonKey)
  );
}

export function createClient() {
  const url = getEnv(envVars.supabaseUrl);
  const anonKey = getEnv(envVars.supabaseAnonKey);

  if (!url || !anonKey) {
    throw new EnvVarMissingError("Supabase (browser client)", [
      envVars.supabaseUrl,
      envVars.supabaseAnonKey,
    ]);
  }

  return createBrowserClient(url, anonKey);
}
