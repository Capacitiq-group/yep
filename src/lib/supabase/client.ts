import { createBrowserClient } from "@supabase/ssr";

import { EnvVarMissingError } from "@/lib/errors";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for Browser Components (anon key, RLS applies).
 *
 * The client is created lazily on first call so the application builds
 * and renders without credentials; only actual database/auth usage
 * requires configuration.
 */
export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== undefined;
}

export function createClient() {
  const config = getSupabaseConfig();

  if (!config) {
    throw new EnvVarMissingError("Supabase (browser client)", [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ]);
  }

  return createBrowserClient<Database>(config.url, config.anonKey);
}
