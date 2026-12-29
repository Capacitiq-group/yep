"use server";

import { redirect } from "next/navigation";

import { errorState, errorStateFrom, notConfiguredState, successState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { authErrorCopy } from "@/lib/auth/errors";
import { parseSafeRedirect } from "@/lib/auth/redirect";
import { getSiteUrl } from "@/lib/site-url";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
} from "@/lib/validation/auth";
import { fieldErrorsFrom } from "@/lib/validation/auth";
import { logUserActivity } from "@/server/auth/activity";
import { removeAvatarObject, setAvatar } from "@/server/auth/avatar-service";
import { getProfile } from "@/server/auth/profile-service";
import { getOnboardingResumePath } from "@/server/onboarding/service";
import { getSessionUser } from "@/server/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isPreviewAccessEnabled } from "@/lib/preview-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Authentication server actions.
 *
 * Security posture:
 *  - Identity and state live server-side; the browser never supplies a
 *    user id anywhere.
 *  - Email existence is not disclosed on login or password recovery
 *    (fixed generic copy); registration duplicate handling is the
 *    documented exception (needed to guide users, see stage report).
 *  - Every failure path returns FormActionState — raw vendor errors,
 *    codes and stack details stay in the server log only.
 *  - redirect() calls sit OUTSIDE try/catch so Next.js redirects are
 *    never swallowed.
 */

function asString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/* ── Registration ─────────────────────────────────────────────────── */

export async function registerAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const parsed = registerSchema.safeParse({
    displayName: asString(formData, "displayName"),
    email: asString(formData, "email"),
    password: asString(formData, "password"),
    confirmPassword: asString(formData, "confirmPassword"),
    acceptTerms: formData.get("acceptTerms") === "on",
  });

  if (!parsed.success) {
    const fieldErrors = fieldErrorsFrom(parsed.error);
    const firstField = Object.keys(fieldErrors)[0];
    return errorState(
      "Check your details",
      firstField && firstField !== "form"
        ? "Some fields need attention before we can create your account."
        : (fieldErrors.form ?? "Please review your details and try again."),
      { fieldErrors }
    );
  }

  const { displayName, email, password } = parsed.data;
  const siteUrl = await getSiteUrl();
  let registeredUserId: string | null = null;

  // ── Preview access mode (Stage 07, Part A) ─────────────────────────
  // Only in the authorised preview environment (explicit env flag +
  // secret; disabled by default). The account is created through the
  // server-side admin client as a GENUINE Supabase Auth user with the
  // email already confirmed, then the user is signed in through the
  // ordinary anon client so the session is a real one. No password is
  // stored anywhere custom, no localStorage, no fake identity. When the
  // mode is disabled (production), this branch never runs and the
  // genuine email-verification flow below applies unchanged.
  if (isPreviewAccessEnabled()) {
    try {
      const admin = createAdminClient();
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });

      if (createError) {
        console.error(`[register:preview] ${createError.code ?? "unknown"}: ${createError.message}`);
        // Preserve the documented duplicate-account exception.
        if (createError.code === "email_exists" || /already.*registered|already.*exists/i.test(createError.message)) {
          const copy = authErrorCopy("user_already_exists");
          return errorState(copy.title, copy.message);
        }
        return errorState(
          "Account not created",
          "The preview environment could not create the account. Check the server logs or try again in a moment."
        );
      }

      if (created.user) {
        registeredUserId = created.user.id;
      }

      // Establish the real session through the anon client (RLS-bound,
      // httpOnly cookies maintained by the proxy — same as any login).
      const supabase = await createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        console.error(`[register:preview] sign-in after create failed: ${signInError.message}`);
        return errorState(
          "Account created — one more step",
          `Your Yep account exists for ${email}. Sign in on the login screen with your email and password to continue.`
        );
      }

      if (registeredUserId) {
        await logUserActivity(registeredUserId, "login", { source: "preview_signup" });
      }
    } catch (error) {
      console.error("[register:preview] unexpected failure:", error);
      return errorStateFrom(error);
    }

    // The simulated verification screen is part of the preview flow:
    // the account is already confirmed server-side, but the owner
    // explicitly asked to keep the familiar "enter a code" step, clearly
    // labelled as preview verification. Any six digits are accepted
    // there (and ONLY there).
    redirect("/verify-email?preview=1");
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // The signup trigger copies this into the new profile.
        data: { display_name: displayName },
        emailRedirectTo: `${siteUrl}/auth/confirm?type=signup`,
      },
    });

    if (error) {
      console.error(`[register] ${error.code ?? "unknown"}: ${error.message}`);
      return errorStateFrom(error);
    }

    // Supabase signals "email already registered" by returning a user
    // with zero identities instead of an error.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const copy = authErrorCopy("user_already_exists");
      return errorState(copy.title, copy.message);
    }

    // Email confirmation enabled: no session yet — instruct the user.
    // (If the project disables confirmation, data.session exists and we
    // send them straight in.)
    if (data.user && !data.session) {
      return successState(
        "Check your inbox",
        `We sent a verification link to ${email}. Click it within the link's validity window to verify your email and continue into Yep.`
      );
    }

    if (data.user) {
      registeredUserId = data.user.id;
      await logUserActivity(data.user.id, "login", { source: "signup" });
    }
  } catch (error) {
    console.error("[register] unexpected failure:", error);
    return errorStateFrom(error);
  }

  // New users land on onboarding (Stage 05) — the resume path goes to
  // the app home once onboarding is complete, so this stays correct
  // for re-registrations on an existing, already-onboarded account.
  const destination = registeredUserId
    ? await getOnboardingResumePath(registeredUserId)
    : "/app/now";
  redirect(destination);
}

/* ── Login ────────────────────────────────────────────────────────── */

export async function loginAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const parsed = loginSchema.safeParse({
    email: asString(formData, "email"),
    password: asString(formData, "password"),
  });

  if (!parsed.success) {
    return errorState("Check your details", "Enter your email address and password.", {
      fieldErrors: fieldErrorsFrom(parsed.error),
    });
  }

  const { email, password } = parsed.data;
  const nextRaw = asString(formData, "next");
  let postAuthDestination = "/app/now";

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      console.error(`[login] ${error.code ?? "unknown"}: ${error.message}`);
      const copy = authErrorCopy(error.code);
      return errorState(copy.title, copy.message, {
        suggestVerification: copy.suggestVerification,
      });
    }

    if (data.user) {
      await logUserActivity(data.user.id, "login");

      // No explicit destination: land where the account actually is —
      // the saved onboarding step or the app home. An explicit safe
      // `next` is honoured as-is; the (application) layout still
      // enforces onboarding there, so nothing can be bypassed.
      if (!nextRaw) {
        postAuthDestination = await getOnboardingResumePath(data.user.id);
      }
    }
  } catch (error) {
    console.error("[login] unexpected failure:", error);
    return errorStateFrom(error);
  }

  redirect(nextRaw ? parseSafeRedirect(nextRaw) : postAuthDestination);
}

/* ── Password recovery request ────────────────────────────────────── */

export async function requestPasswordResetAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const parsed = forgotPasswordSchema.safeParse({
    email: asString(formData, "email"),
  });

  if (!parsed.success) {
    return errorState("Check your details", "Enter the email address on your account.", {
      fieldErrors: fieldErrorsFrom(parsed.error),
    });
  }

  const { email } = parsed.data;
  const siteUrl = await getSiteUrl();

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/confirm?type=recovery`,
    });
    if (error) {
      console.error(`[recovery-request] ${error.code ?? "unknown"}: ${error.message}`);
      // Fixed generic copy regardless of the vendor error, so unknown
      // emails are never confirmed by this endpoint. Rate-limit copy is
      // the exception users genuinely need.
      if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
        const copy = authErrorCopy(error.code);
        return errorState(copy.title, copy.message);
      }
      return successState(
        "Check your inbox",
        `If an account exists for ${email}, a password reset link is on its way. The link expires after a short validity window.`
      );
    }
  } catch (error) {
    console.error("[recovery-request] unexpected failure:", error);
    // Still generic: a network blip must not confirm email existence.
    return successState(
      "Check your inbox",
      `If an account exists for ${email}, a password reset link is on its way. The link expires after a short validity window.`
    );
  }

  return successState(
    "Check your inbox",
    `If an account exists for ${email}, a password reset link is on its way. The link expires after a short validity window.`
  );
}

/* ── Resend verification email ────────────────────────────────────── */

export async function resendVerificationAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const parsed = resendVerificationSchema.safeParse({
    email: asString(formData, "email"),
  });

  if (!parsed.success) {
    return errorState("Check your details", "Enter the email address you registered with.", {
      fieldErrors: fieldErrorsFrom(parsed.error),
    });
  }

  const { email } = parsed.data;
  const siteUrl = await getSiteUrl();

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${siteUrl}/auth/confirm?type=signup` },
    });

    if (error) {
      console.error(`[resend-verification] ${error.code ?? "unknown"}: ${error.message}`);
      if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
        const copy = authErrorCopy(error.code);
        return errorState(copy.title, copy.message);
      }
      // Generic for everything else — no account existence disclosure.
      return successState(
        "Verification email",
        `If ${email} still needs verification, a new link is on its way.`
      );
    }

    return successState(
      "Verification email sent",
      `If ${email} still needs verification, a new link is on its way. It expires after a short validity window.`
    );
  } catch (error) {
    console.error("[resend-verification] unexpected failure:", error);
    return errorStateFrom(error);
  }
}

/* ── Password update (reset flow) ─────────────────────────────────── */

export async function updatePasswordAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const parsed = resetPasswordSchema.safeParse({
    password: asString(formData, "password"),
    confirmPassword: asString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return errorState("Check your new password", "Your passwords need attention below.", {
      fieldErrors: fieldErrorsFrom(parsed.error),
    });
  }

  let userId: string | null = null;

  try {
    const supabase = await createClient();
    // The recovery link established a session; updateUser requires it.
    // A missing session means the link expired or was already used.
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      return errorState(
        "Link expired",
        "This password reset link is invalid or has expired. Request a fresh link and use it within its validity window."
      );
    }
    userId = data.user.id;

    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (error) {
      console.error(`[update-password] ${error.code ?? "unknown"}: ${error.message}`);
      return errorStateFrom(error);
    }
  } catch (error) {
    console.error("[update-password] unexpected failure:", error);
    return errorStateFrom(error);
  }

  if (userId) {
    await logUserActivity(userId, "password_changed", { via: "reset_flow" });
  }

  return successState(
    "Password updated",
    "Your password has been changed. You can now continue into Yep with your new password."
  );
}

/* ── Avatar (browser uploads the bytes; action validates the path) ── */

export async function updateAvatarAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  if (!isSupabaseConfigured()) return notConfiguredState();

  const user = await getSessionUser();
  if (!user) {
    return errorState("Session expired", "Sign in again to update your avatar.");
  }

  const path = asString(formData, "path");
  const remove = formData.get("remove") === "true";

  const profile = await getProfile(user.id);
  const previousPath = profile?.avatar_url ?? null;

  if (remove) {
    if (previousPath) {
      const supabase = await createClient();
      const { error } = await supabase
        .from("user_profiles")
        .update({ avatar_url: null })
        .eq("id", user.id);
      if (error) {
        console.error(`[avatar] clear failed for ${user.id}: ${error.message}`);
        return errorState("Avatar not removed", "Please try again.");
      }
      await removeAvatarObject(user.id, previousPath);
    }
    return successState("Avatar removed", "Your profile shows your initials again.");
  }

  if (!path) {
    return errorState("Nothing to save", "Choose an image to upload first.");
  }

  const result = await setAvatar(user.id, path, previousPath);
  if (!result.ok) {
    return errorState("Avatar not saved", result.message ?? "Please try a different image.");
  }

  return successState("Avatar saved", "Your new avatar is now part of your profile.");
}

/* ── Logout ───────────────────────────────────────────────────────── */

export async function logoutAction(): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/");
  }

  const user = await getSessionUser();
  const supabase = await createClient();

  if (user) {
    // Log BEFORE signing out — the RPC needs the authenticated session.
    await logUserActivity(user.id, "logout");
  }

  try {
    await supabase.auth.signOut();
  } catch (error) {
    console.error("[logout] signOut failure:", error);
  }

  redirect("/");
}
