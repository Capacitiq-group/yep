import { NextResponse } from "next/server";
import { z } from "zod";

import {
  PREVIEW_SECRET_HEADER,
  isPreviewAccessEnabled,
  previewSecretMatches,
} from "@/lib/preview-access";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Owner preview bootstrap (Stage 07, Part A).
 *
 * A server-only, secret-gated endpoint for FIRST-TIME setup in the
 * authorised preview environment: it creates the owner's persistent,
 * GENUINE Supabase Auth account (email pre-confirmed) — or confirms and
 * recovers an existing account — without any email delivery. After the
 * account exists, ordinary login works exactly as in production.
 *
 * Guarantees:
 *  - Disabled by default. Without YEP_PREVIEW_ACCESS_ENABLED="true" the
 *    route answers 404 like any unknown path (tests assert this).
 *  - Requires the shared preview secret in the
 *    `x-yep-preview-secret` header (timing-safe comparison). A wrong or
 *    missing secret answers 401 with fixed, non-leaking copy.
 *  - Never exposes the service-role key or any secret in a response;
 *    vendor errors stay in the server log.
 *  - Never creates a shared/known-password account for visitors: the
 *    credentials come from THIS request only (the owner, holding the
 *    secret, chooses them). It does not sign anyone in.
 *  - Production authentication is untouched: with the flag unset, real
 *    email verification remains the only way to activate an account.
 *
 * Usage (from a private terminal, never from a browser page):
 *   curl -X POST "$PREVIEW_URL/api/preview/bootstrap" \
 *     -H "content-type: application/json" \
 *     -H "x-yep-preview-secret: $YEP_PREVIEW_ACCESS_SECRET" \
 *     -d '{"displayName":"…","email":"…","password":"…"}'
 *
 * See docs/AUTHENTICATION.md for the full walkthrough.
 *
 * NOTE: under `cacheComponents`, route segment configs like
 * `runtime`/`dynamic` are not allowed — this route reads no caches and
 * always responds at request time by nature of reading headers + body.
 */

const bootstrapSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Name needs at least 2 characters.")
    .max(60, "Name can be at most 60 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.").max(254)),
  password: z
    .string()
    .min(8, "Passwords need at least 8 characters.")
    .max(72, "Passwords can be at most 72 characters.")
    .regex(/[A-Za-z]/, "Include at least one letter.")
    .regex(/[0-9]/, "Include at least one number."),
});

/** Page size + page cap for the email lookup (a preview-only tool). */
const LIST_PAGE_SIZE = 200;
const LIST_MAX_PAGES = 10;

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Feature gate — fails closed. Production: 404, feature invisible.
  if (!isPreviewAccessEnabled()) {
    return json({ error: "not_found" }, 404);
  }

  // 2. Secret gate — timing-safe, fixed copy on failure.
  const candidate =
    request.headers.get(PREVIEW_SECRET_HEADER) ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    null;
  if (!previewSecretMatches(candidate)) {
    return json({ error: "invalid_secret" }, 401);
  }

  // 3. Input validation.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_body", message: "Request body must be JSON." }, 400);
  }
  const parsed = bootstrapSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return json(
      { error: "invalid_body", message: first?.message ?? "Check the provided details." },
      400
    );
  }
  const { displayName, email, password } = parsed.data;

  // 4. Admin operations — server-side only, secrets never serialised.
  try {
    const admin = createAdminClient();

    // Look for an existing account (bootstrap doubles as recovery for
    // accounts created before the mode was enabled).
    let existingId: string | null = null;
    for (let page = 1; page <= LIST_MAX_PAGES; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: LIST_PAGE_SIZE });
      if (error) {
        console.error(`[preview:bootstrap] listUsers failed: ${error.message}`);
        return json({ error: "admin_unavailable" }, 502);
      }
      const match = data.users.find((user) => user.email?.toLowerCase() === email);
      if (match) {
        existingId = match.id;
        break;
      }
      if (data.users.length < LIST_PAGE_SIZE) break;
    }

    if (existingId) {
      // Confirm the email and sync the chosen credentials — the owner
      // holds the secret, so this is the documented recovery path.
      const { error } = await admin.auth.admin.updateUserById(existingId, {
        email_confirm: true,
        password,
        user_metadata: { display_name: displayName },
      });
      if (error) {
        console.error(`[preview:bootstrap] updateUser failed: ${error.message}`);
        return json({ error: "admin_unavailable" }, 502);
      }
      return json(
        {
          ok: true,
          action: "confirmed_existing",
          email,
          nextStep: "Sign in at /login with this email and password.",
        },
        200
      );
    }

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (error) {
      console.error(`[preview:bootstrap] createUser failed: ${error.message}`);
      return json({ error: "admin_unavailable" }, 502);
    }

    return json(
      {
        ok: true,
        action: "created",
        email,
        userId: created.user?.id,
        nextStep: "Sign in at /login with this email and password.",
      },
      201
    );
  } catch (error) {
    console.error("[preview:bootstrap] unexpected failure:", error);
    return json({ error: "admin_unavailable" }, 502);
  }
}

/** Anything other than POST is refused without leaking the feature. */
export async function GET(): Promise<NextResponse> {
  if (!isPreviewAccessEnabled()) return json({ error: "not_found" }, 404);
  return json({ error: "method_not_allowed" }, 405);
}
