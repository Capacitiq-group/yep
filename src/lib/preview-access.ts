import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { envVars, getEnv } from "@/lib/env";

/**
 * Private development/preview access mode (Stage 07, Part A).
 *
 * Purpose: let the owner register, sign in and use the REAL Yep
 * application in an authorised preview environment without Resend, a
 * custom domain or real email delivery — while keeping genuine Supabase
 * Auth identities and sessions, and while keeping production
 * authentication completely untouched.
 *
 * Hard rules (all enforced here and in the callers):
 *  - DISABLED BY DEFAULT. The feature is active only when BOTH
 *    YEP_PREVIEW_ACCESS_ENABLED === "true" AND YEP_PREVIEW_ACCESS_SECRET
 *    are set in the server environment. NODE_ENV is deliberately NOT
 *    consulted: Vercel preview deployments run production optimisations.
 *  - The secret never leaves the server. Nothing here is importable
 *    from a Client Component ("server-only" guard) and no value from
 *    this module is ever serialised into props.
 *  - Secret comparisons are timing-safe (both sides hashed to a fixed
 *    length first, so no length leak either).
 *  - Production (variables unset) resolves every helper to "disabled",
 *    so simulated verification codes are never accepted and the
 *    preview bootstrap endpoint renders 404. Tests prove this.
 *
 * See docs/AUTHENTICATION.md for enabling, first-time setup and how to
 * disable the mode.
 */

/** Header the owner bootstrap endpoint requires for its secret. */
export const PREVIEW_SECRET_HEADER = "x-yep-preview-secret";

/**
 * Whether the authorised preview environment has switched the mode on.
 * Requires the explicit flag AND a non-empty secret — enabling without
 * a secret would silently weaken the bootstrap endpoint.
 */
export function isPreviewAccessEnabled(): boolean {
  const enabled = getEnv(envVars.previewAccessEnabled);
  const secret = getEnv(envVars.previewAccessSecret);
  return enabled === "true" && typeof secret === "string" && secret.length > 0;
}

/** Hash to a fixed length so timingSafeEqual never throws and no
 * length information about either value can leak. */
function hash(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Timing-safe comparison of a candidate value against the configured
 * preview secret. Returns false when the mode is disabled or the
 * candidate is missing — never throws.
 */
export function previewSecretMatches(candidate: string | null | undefined): boolean {
  if (!candidate) return false;
  const secret = getEnv(envVars.previewAccessSecret);
  if (!secret) return false;
  return timingSafeEqual(hash(candidate), hash(secret));
}
