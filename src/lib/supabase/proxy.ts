import "server-only";

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { envVars, getEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Supabase client for the Proxy (per-request cookie exchange).
 *
 * Follows the @supabase/ssr pattern: cookies are mirrored onto the
 * request so the auth client can read the session, and onto a fresh
 * response so refreshed tokens reach the browser. This is what keeps
 * sessions alive across requests — the proxy is session maintenance,
 * NOT the permission boundary (server components and RLS remain that).
 */
export function createProxyClient(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = getEnv(envVars.supabaseUrl);
  const anonKey = getEnv(envVars.supabaseAnonKey);

  const supabase = createServerClient<Database>(url ?? "", anonKey ?? "", {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  return { supabase, getResponse: () => response };
}
