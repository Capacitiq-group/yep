import { NextResponse, type NextRequest } from "next/server";

import { parseSafeRedirect } from "@/lib/auth/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getOnboardingResumePath } from "@/server/onboarding/service";

/**
 * Code-exchange endpoint for same-browser auth flows
 * (`/auth/callback?code=…`). Cross-browser email links use
 * `/auth/confirm?token_hash=…` instead.
 *
 * Exchanges the one-time code for a session (cookies are set through
 * the server client), then continues to the caller's `next`
 * destination — validated, defaulting to the application home.
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(new URL("/verify-email?status=error&reason=invalid", requestUrl));
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/verify-email?status=error&reason=unconfigured", requestUrl));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error(
      `[auth/callback] exchange failed (${error.code ?? "unknown"}): ${error.message}`
    );
    return NextResponse.redirect(
      new URL("/verify-email?status=error&reason=expired", requestUrl)
    );
  }

  // Default to the account's real destination: the saved onboarding
  // step while onboarding is unfinished, the app home once complete.
  const { data } = await supabase.auth.getUser();
  const fallback = data.user
    ? await getOnboardingResumePath(data.user.id)
    : "/app/now";
  return NextResponse.redirect(
    new URL(parseSafeRedirect(next, fallback), requestUrl)
  );
}
