import { NextResponse, type NextRequest } from "next/server";

import { buildLoginRedirectUrl } from "@/lib/auth/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createProxyClient } from "@/lib/supabase/proxy";

/**
 * Proxy (Next.js 16's evolution of middleware).
 *
 * Responsibilities, in order:
 *  1. Refresh Supabase auth cookies on every request so sessions stay
 *     alive (the @supabase/ssr session-maintenance pattern).
 *  2. Route guards, as an optimistic first layer — server components
 *     and Row Level Security remain the real permission boundary.
 *
 * Guard matrix:
 *   /                  signed-in users go to /app/now (onboarding
 *                      completion is enforced by the layouts — an
 *                      unfinished account continues through /app/now
 *                      into the saved onboarding step); signed-out
 *                      visitors see the public entry screen
 *   /app/**            requires a verified session → else /login?next=…
 *   /onboarding/**     requires a verified session → else /login?next=…
 *                      (completion itself is enforced server-side by
 *                      the (application) and (onboarding) layouts)
 *   /reset-password    requires a recovery session → else /forgot-password
 *   /login /register
 *   /forgot-password   signed-in users go to their destination instead
 *   everything else    passes through
 */

const PROTECTED_PREFIX = "/app/";
const PROTECTED_EXACT = "/app";
const ONBOARDING_PREFIX = "/onboarding/";
const ONBOARDING_EXACT = "/onboarding";
const RESET_PASSWORD_PATH = "/reset-password";
const SIGNED_OUT_ONLY_PATHS = new Set(["/login", "/register", "/forgot-password"]);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Without Supabase credentials there is no session to maintain —
  // degrade honestly: guards treat everyone as signed out, public
  // pages render normally.
  if (!isSupabaseConfigured()) {
    if (pathname === PROTECTED_EXACT || pathname.startsWith(PROTECTED_PREFIX)) {
      return NextResponse.redirect(
        new URL(buildLoginRedirectUrl(pathname + search), request.url)
      );
    }
    if (pathname === ONBOARDING_EXACT || pathname.startsWith(ONBOARDING_PREFIX)) {
      return NextResponse.redirect(
        new URL(buildLoginRedirectUrl(pathname + search), request.url)
      );
    }
    if (pathname === RESET_PASSWORD_PATH) {
      return NextResponse.redirect(
        new URL("/forgot-password?reason=expired", request.url)
      );
    }
    return NextResponse.next();
  }

  const { supabase, getResponse } = createProxyClient(request);

  // IMPORTANT: no work between client creation and getUser() — the
  // client may rewrite cookies via setAll during this call.
  const { data, error } = await supabase.auth.getUser();
  const user = error ? null : data.user;

  // ── Protected application area ────────────────────────────────────
  if (pathname === PROTECTED_EXACT || pathname.startsWith(PROTECTED_PREFIX)) {
    if (!user) {
      return NextResponse.redirect(
        new URL(buildLoginRedirectUrl(pathname + search), request.url)
      );
    }
    return getResponse();
  }

  // ── Onboarding is part of the signed-in area ──────────────────────
  // The proxy only checks the session (optimistic layer); whether a
  // signed-in user still needs onboarding is decided server-side by
  // the (onboarding) and (application) layouts, which read the real
  // completion flag.
  if (pathname === ONBOARDING_EXACT || pathname.startsWith(ONBOARDING_PREFIX)) {
    if (!user) {
      return NextResponse.redirect(
        new URL(buildLoginRedirectUrl(pathname + search), request.url)
      );
    }
    return getResponse();
  }

  // ── Password reset needs the recovery session ─────────────────────
  if (pathname === RESET_PASSWORD_PATH) {
    if (!user) {
      return NextResponse.redirect(
        new URL("/forgot-password?reason=expired", request.url)
      );
    }
    return getResponse();
  }

  // ── The root is a door, not a destination ─────────────────────────
  // Signed-in users belong in the product. The onboarding gate lives
  // in the (application) layout: an account that has not finished
  // onboarding continues from /app/now into its saved step, so this
  // redirect can never loop (the entry page has no guard of its own).
  if (user && pathname === "/") {
    return NextResponse.redirect(new URL("/app/now", request.url));
  }

  // ── Signed-in users don't need sign-in screens ─────────────────────
  if (user && SIGNED_OUT_ONLY_PATHS.has(pathname)) {
    return NextResponse.redirect(new URL("/app/now", request.url));
  }

  return getResponse();
}

export const config = {
  matcher: [
    /*
     * Everything except Next.js internals and static assets. Auth
     * callback routes are included so token exchanges refresh cookies.
     */
    "/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
