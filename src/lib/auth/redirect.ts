/**
 * Safe redirect handling for authentication flows.
 *
 * `?next=` parameters are attacker-controllable, so every consumer
 * validates through this module before navigating. Only same-origin
 * absolute paths within the application are accepted — never protocol-
 * relative URLs, external hosts or the auth pages themselves (which
 * would bounce signed-in users in a loop).
 */

/** Destinations that must never be used as a redirect target. */
const BLOCKED_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/auth/",
] as const;

const DEFAULT_REDIRECT = "/app/now";

export function isSafeRedirectPath(value: unknown): value is string {
  if (typeof value !== "string") return false;
  // Reject empty, absolute URLs, protocol-relative and backslash tricks.
  if (value.length === 0 || value.length > 512) return false;
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//") || value.startsWith("/\\")) return false;
  if (value.includes("://") || value.includes("\\\\")) return false;
  // Control characters could confuse downstream parsers.
  if (/[\r\n\u0000-\u001F]/.test(value)) return false;
  const lower = value.toLowerCase();
  for (const prefix of BLOCKED_PREFIXES) {
    if (lower === prefix || lower.startsWith(prefix)) return false;
  }
  return true;
}

/**
 * Resolve a `next` query parameter to a safe internal path, falling
 * back to the application home. Safe inputs pass through unchanged.
 */
export function parseSafeRedirect(value: unknown, fallback = DEFAULT_REDIRECT): string {
  if (isSafeRedirectPath(value)) return value;
  return fallback;
}

/** Build a login URL that remembers the originally requested page. */
export function buildLoginRedirectUrl(requestedPath: string): string {
  if (isSafeRedirectPath(requestedPath)) {
    return `/login?next=${encodeURIComponent(requestedPath)}`;
  }
  return "/login";
}
