import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { EnvVarMissingError } from "@/lib/errors";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for Server Components, Route Handlers and Server
 * Actions (anon key — RLS applies; the user's cookies carry the
 * session, so every query runs as the signed-in user). The proxy
 * (`src/proxy.ts`) refreshes sessions on every request; this client
 * reads the cookies it maintains.
 */
export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== undefined;
}

export async function createClient() {
  // Read cookies FIRST: under Cache Components this marks the render as
  // runtime IO at prerender time (the Suspense shell ships instead), so
  // the credential check below only ever runs on real requests.
  const cookieStore = await cookies();

  const config = getSupabaseConfig();

  if (!config) {
    throw new EnvVarMissingError("Supabase (server client)", [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ]);
  }

  return createServerClient<Database>(config.url, config.anonKey, {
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
          // Called from a Server Component render (read-only cookies).
          // Session refresh happens in the proxy, so this is safe to
          // ignore here.
        }
      },
    },
  });
}
