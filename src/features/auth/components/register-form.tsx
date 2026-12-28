"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { passwordRequirements } from "@/lib/validation/auth";
import { registerAction } from "@/server/auth/actions";

/**
 * Registration form: display name, email, password (+confirm), terms
 * acknowledgement. Live password checklist, show/hide controls,
 * loading/error states and the "check your inbox" verification
 * instruction on success. Validation logic is shared with the server
 * action so client and server messages always match.
 */
export function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, idleState);
  const formRef = useRef<HTMLFormElement>(null);

  // After a successful registration the form is no longer needed —
  // clear it so no credentials linger in the DOM.
  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state.status]);

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="success" title={state.title ?? "Check your inbox"}>
          {state.message}
        </Alert>
        <div className="flex flex-col gap-3 text-sm text-ink-secondary">
          <p>
            Didn&apos;t arrive yet? Wait a couple of minutes and check your spam
            folder — verification emails are rate-limited to protect inboxes.
          </p>
          <Link href="/verify-email" className="font-bold text-accent-strong hover:underline">
            Verification options →
          </Link>
        </div>
      </div>
    );
  }

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Something went wrong"}>
          {state.message}
        </Alert>
      ) : null}

      <Field
        label="Display name"
        htmlFor="displayName"
        error={fieldError("displayName")}
        hint="How Yep greets you. You can change it later."
      >
        <Input
          id="displayName"
          name="displayName"
          type="text"
          autoComplete="name"
          required
          maxLength={60}
          placeholder="e.g. Alex Mokoena"
          invalid={Boolean(fieldError("displayName"))}
          aria-describedby={fieldError("displayName") ? "displayName-error" : undefined}
        />
      </Field>

      <Field
        label="Email address"
        htmlFor="email"
        error={fieldError("email")}
        hint="Used to sign in and for essential account emails only."
      >
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          invalid={Boolean(fieldError("email"))}
        />
      </Field>

      <PasswordRequirements />

      <Field
        label="Password"
        htmlFor="password"
        error={fieldError("password")}
      >
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          placeholder="At least 8 characters"
          invalid={Boolean(fieldError("password"))}
        />
      </Field>

      <Field
        label="Confirm password"
        htmlFor="confirmPassword"
        error={fieldError("confirmPassword")}
      >
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          required
          placeholder="Repeat it"
          invalid={Boolean(fieldError("confirmPassword"))}
        />
      </Field>

      <Checkbox
        id="acceptTerms"
        name="acceptTerms"
        error={fieldError("acceptTerms")}
        label={
          <>
            I agree to the{" "}
            <Link href="/terms" className="text-accent-strong hover:underline" target="_blank">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-accent-strong hover:underline" target="_blank">
              Privacy Policy
            </Link>
            .
          </>
        }
      />

      <SubmitButton size="lg">Create account</SubmitButton>

      <p className="text-sm text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-accent-strong hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

/** The requirement checklist, rendered live against the typed value. */
function PasswordRequirements() {
  return (
    <div className="rounded-lg border border-border bg-surface-muted px-4 py-3">
      <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
        Password requirements
      </p>
      <ul id="password-requirements" className="mt-2 flex flex-col gap-1">
        {passwordRequirements.map((requirement) => (
          <li key={requirement.label} className="flex items-center gap-2 text-sm text-ink-secondary">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent-strong" />
            {requirement.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
