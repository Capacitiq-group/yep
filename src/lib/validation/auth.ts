/**
 * Shared validation schemas for authentication forms.
 *
 * One schema per trust boundary, reused by client components (UX) and
 * server actions (security) so error messages always match. The server
 * action is the authority — client validation never substitutes for it.
 */

import { z } from "zod";

/* ── Primitives ─────────────────────────────────────────────────────── */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254, "Email addresses are at most 254 characters."));

export const displayNameSchema = z
  .string({ error: "Enter your name." })
  .trim()
  .min(2, "Your name needs at least 2 characters.")
  .max(60, "Your name can be at most 60 characters.");

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9_]{3,30}$/,
    "Usernames use 3–30 lowercase letters, numbers or underscores."
  )
  .optional()
  .or(z.literal(""));

/** Registration passwords: length plus letter + number. */
export const newPasswordSchema = z
  .string({ error: "Choose a password." })
  .min(8, "Passwords need at least 8 characters.")
  .max(72, "Passwords can be at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

/** Login accepts any non-empty password — rules would leak requirements. */
export const loginPasswordSchema = z
  .string({ error: "Enter your password." })
  .min(1, "Enter your password.");

/* ── Forms ──────────────────────────────────────────────────────────── */

export const registerSchema = z
  .object({
    displayName: displayNameSchema,
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.boolean(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .refine((data) => data.acceptTerms, {
    path: ["acceptTerms"],
    message: "Please accept the Terms of Service and Privacy Policy.",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

/* ── Field lists (stable ordering for error surfaces) ───────────────── */

export const registerFieldNames = ["displayName", "email", "password", "confirmPassword", "acceptTerms"] as const;
export const loginFieldNames = ["email", "password"] as const;

/* ── Helpers ─────────────────────────────────────────────────────────── */

/** Flatten a Zod error into a { field: firstMessage } map. */
export function fieldErrorsFrom(zodError: z.ZodError): Record<string, string> {
  const flat = zodError.flatten();
  const errors: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flat.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      errors[key] = String(messages[0]);
    }
  }
  if (flat.formErrors.length > 0) {
    errors.form = flat.formErrors[0];
  }
  return errors;
}

/** Password requirement checklist consumed by both UI and copy. */
export const passwordRequirements = [
  { label: "At least 8 characters", test: (value: string) => value.length >= 8 },
  { label: "At least one letter", test: (value: string) => /[A-Za-z]/.test(value) },
  { label: "At least one number", test: (value: string) => /[0-9]/.test(value) },
] as const;
