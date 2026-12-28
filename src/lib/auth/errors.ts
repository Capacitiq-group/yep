/**
 * Authentication error mapping.
 *
 * Supabase Auth error codes are translated into short, actionable,
 * user-facing copy. Raw vendor messages, codes and HTTP details are
 * never surfaced to users — server actions log them instead (section
 * 12 of the stage brief). `email_not_confirmed` is the one specific
 * case we surface: it is required to guide users into verification,
 * and the trade-off is documented in the stage report.
 */

export interface AuthErrorCopy {
  /** Short heading for alert components. */
  title: string;
  /** One-to-two sentence explanation with a recovery path. */
  message: string;
  /** Whether the "verify your email" flow should be offered. */
  suggestVerification?: boolean;
  /** Whether this is likely transient (network / service side). */
  retryable?: boolean;
}

type AuthErrorCode =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "user_already_exists"
  | "weak_password"
  | "same_password"
  | "over_email_send_rate_limit"
  | "over_request_rate_limit"
  | "user_banned"
  | "user_not_found"
  | "otp_expired"
  | "session_expired"
  | "refresh_token_not_found"
  | "bad_jwt"
  | "signup_disabled"
  | "validation_failed";

const COPY: Record<AuthErrorCode, AuthErrorCopy> = {
  invalid_credentials: {
    title: "Couldn't sign you in",
    message: "That email address and password don't match an account. Check them and try again.",
  },
  email_not_confirmed: {
    title: "Verify your email first",
    message:
      "This account hasn't confirmed its email address yet. Check your inbox for the verification link, or send a new one below.",
    suggestVerification: true,
  },
  user_already_exists: {
    title: "Account already exists",
    message: "An account with this email already exists. Try signing in instead, or reset your password.",
  },
  weak_password: {
    title: "Password too weak",
    message: "Choose a stronger password: at least 8 characters, with a letter and a number.",
  },
  same_password: {
    title: "Pick a new password",
    message: "The new password must be different from the current one.",
  },
  over_email_send_rate_limit: {
    title: "Too many emails",
    message:
      "Email delivery is rate-limited to protect everyone's inboxes. Please wait a few minutes and try again.",
  },
  over_request_rate_limit: {
    title: "Too many attempts",
    message: "You're trying too quickly. Take a short break and try again.",
  },
  user_banned: {
    title: "Account unavailable",
    message: "This account can't be signed into right now. Contact support if you think this is a mistake.",
  },
  user_not_found: {
    title: "Couldn't send email",
    message: "If an account exists for this address, the email is on its way.",
  },
  otp_expired: {
    title: "Link expired",
    message: "This link has expired. Request a fresh one and use it within its validity window.",
  },
  session_expired: {
    title: "Session expired",
    message: "Your session has expired. Sign in again to continue.",
  },
  refresh_token_not_found: {
    title: "Session expired",
    message: "Your session is no longer valid. Sign in again to continue.",
  },
  bad_jwt: {
    title: "Session invalid",
    message: "Your session is no longer valid. Sign in again to continue.",
  },
  signup_disabled: {
    title: "Registration unavailable",
    message: "New registrations are temporarily disabled. Please try again later.",
  },
  validation_failed: {
    title: "Check your details",
    message: "Some details couldn't be validated. Review the highlighted fields and try again.",
  },
};

/** Copy for error codes Supabase may add in future releases. */
const FALLBACK: AuthErrorCopy = {
  title: "Something went wrong",
  message: "The sign-in service reported a problem. Please try again in a moment.",
  retryable: true,
};

const NETWORK: AuthErrorCopy = {
  title: "Can't reach the service",
  message:
    "We couldn't connect to the authentication service. Check your internet connection and try again.",
  retryable: true,
};

const NOT_CONFIGURED: AuthErrorCopy = {
  title: "Service not configured",
  message:
    "Authentication isn't configured on this deployment yet. The operator needs to add the Supabase credentials (see README.md, “Environment variables”).",
};

const GENERIC_SERVER: AuthErrorCopy = {
  title: "Something went wrong",
  message: "An unexpected error occurred. Please try again in a moment.",
  retryable: true,
};

export function authErrorCopy(code: string | undefined | null): AuthErrorCopy {
  if (code && code in COPY) {
    return COPY[code as AuthErrorCode];
  }
  return FALLBACK;
}

/** Copy for unexpected shapes: network failures, thrown errors, etc. */
export function authFailureCopy(error: unknown): AuthErrorCopy {
  if (error instanceof Error) {
    const code = (error as { code?: string }).code;
    if (code) return authErrorCopy(code);
    // supabase-js signals network failures as TypeError (fetch failed).
    if (error.name === "TypeError" || /fetch|network/i.test(error.message)) {
      return NETWORK;
    }
  }
  return GENERIC_SERVER;
}

export { NOT_CONFIGURED as notConfiguredCopy, GENERIC_SERVER as genericServerCopy };
