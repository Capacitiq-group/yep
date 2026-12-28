import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { envVars, getEnv, requireEnv } from "@/lib/env";
import { EnvVarMissingError } from "@/lib/errors";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Service-role Supabase client — BYPASSES ROW LEVEL SECURITY.
 *
 * Hard rules:
 * - Never import this module from a Client Component (the "server-only"
 *   guard makes that a build-time error).
 * - Never log or serialize the service-role key.
 * - Only for trusted, explicitly authorized server-side jobs (admin
 *   operations, scheduled maintenance). Default to the anon server
 *   client in `server.ts` so RLS stays the single source of permission.
 */
export function isSupabaseAdminConfigured(): boolean {
  return Boolean(
    getEnv(envVars.supabaseUrl) && getEnv(envVars.supabaseServiceRoleKey)
  );
}

export function createAdminClient() {
  const url = requireEnv(envVars.supabaseUrl, "Supabase (admin client)");
  const serviceRoleKey = getEnv(envVars.supabaseServiceRoleKey);

  if (!serviceRoleKey) {
    throw new EnvVarMissingError("Supabase (admin client)", [
      envVars.supabaseServiceRoleKey,
    ]);
  }

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
