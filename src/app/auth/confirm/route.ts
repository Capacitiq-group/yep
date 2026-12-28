import { NextResponse, type NextRequest } from "next/server";

import { parseSafeRedirect } from "@/lib/auth/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { logUserActivity } from "@/server/auth/activity";

/**
 * Email link confirmation endpoint.
 *
 * Supabase email templates link here with a `token_hash`:
 *   /auth/confirm?token_hash=<hash>&type=signup|recovery
 *
 * This works across browsers and mail clients because the token is
 * self-contained (no PKCE verifier cookie required). A same-browser
 * `/auth/callback?code=…` exchange is also supported for flows that
 * use it.
 *
 * After a successful exchange the user HAS a session:
 *   signup   → /verify-email?status=success (guides into the app)
 *   recovery → /reset-password (sets the new password)
 * Failures land on the matching page with an explicit expired/invalid
 * state — never a raw vendor error.
 */

const VERIFY_TYPES = new Set(["signup", "recovery", "email"]);

function redirectTo(requestUrl: URL, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, requestUrl));
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const rawType = requestUrl.searchParams.get("type") ?? "";
  const next = requestUrl.searchParams.get("next");

  const type = (VERIFY_TYPES.has(rawType) ? rawType : "email") as
    | "signup"
    | "recovery"
    | "email";

  if (!tokenHash) {
    return redirectTo(
      requestUrl,
      type === "recovery"
        ? "/forgot-password?reason=missing"
        : "/verify-email?status=error&reason=invalid"
    );
  }

  if (!isSupabaseConfigured()) {
    return redirectTo(requestUrl, "/verify-email?status=error&reason=unconfigured");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });

  if (error) {
    console.error(
      `[auth/confirm] verifyOtp failed (${error.code ?? "unknown"}): ${error.message}`
    );
    if (type === "recovery") {
      return redirectTo(requestUrl, "/forgot-password?reason=expired");
    }
    const reason = error.code === "otp_expired" ? "expired" : "invalid";
    return redirectTo(requestUrl, `/verify-email?status=error&reason=${reason}`);
  }

  if (type === "recovery") {
    return redirectTo(requestUrl, parseSafeRedirect(next, "/reset-password"));
  }

  // Identify the now-signed-in user for the activity log.
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    await logUserActivity(data.user.id, "email_verified");
  }

  return redirectTo(requestUrl, parseSafeRedirect(next, "/verify-email?status=success"));
}
