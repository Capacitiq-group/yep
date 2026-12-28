import { EnvVarMissingError } from "@/lib/errors";

/**
 * Central registry of environment variable names, with safe accessors.
 *
 * Rules enforced by convention across the codebase:
 * - Server secrets (SUPABASE_SERVICE_ROLE_KEY, DEEPSEEK_API_KEY,
 *   RESEND_API_KEY, PAYSTACK_SECRET_KEY) are read lazily, only inside
 *   server-only modules, at the moment an operation runs — never at
 *   import time, so the app builds and boots without credentials.
 * - Only variables with the NEXT_PUBLIC_ prefix may reach the browser.
 * - Every integration module exposes an `isXConfigured()` helper so UI
 *   can adapt availability without try/catching env errors.
 */
export const envVars = {
  supabaseUrl: "NEXT_PUBLIC_SUPABASE_URL",
  supabaseAnonKey: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  supabaseServiceRoleKey: "SUPABASE_SERVICE_ROLE_KEY",
  deepseekApiKey: "DEEPSEEK_API_KEY",
  resendApiKey: "RESEND_API_KEY",
  emailFrom: "EMAIL_FROM",
  paystackSecretKey: "PAYSTACK_SECRET_KEY",
  paystackCurrency: "PAYSTACK_CURRENCY",
  siteUrl: "NEXT_PUBLIC_SITE_URL",
} as const;

export type EnvVarName = (typeof envVars)[keyof typeof envVars];

/**
 * Read an environment variable. Returns undefined when unset or blank,
 * so empty strings in `.env` files behave the same as absence.
 * The `string & {}` branch keeps autocomplete for known names while
 * allowing ad-hoc names in tests.
 */
export function getEnv(name: EnvVarName | (string & {})): string | undefined {
  const value = process.env[name];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Read a required environment variable or raise a descriptive error. */
export function requireEnv(
  name: EnvVarName | (string & {}),
  integration: string
): string {
  const value = getEnv(name);
  if (!value) {
    throw new EnvVarMissingError(integration, [name]);
  }
  return value;
}
