import { envVars, getEnv } from "@/lib/env";

/**
 * Shared Supabase configuration access — safe to import from the
 * browser client, server client and the proxy runtime alike. Values are
 * read lazily so the app builds and boots without credentials; only
 * actual integration usage requires configuration.
 */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseConfig | undefined {
  const url = getEnv(envVars.supabaseUrl);
  const anonKey = getEnv(envVars.supabaseAnonKey);
  if (!url || !anonKey) return undefined;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== undefined;
}
