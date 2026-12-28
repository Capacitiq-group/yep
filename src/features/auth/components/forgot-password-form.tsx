"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { requestPasswordResetAction } from "@/server/auth/actions";

/**
 * Password recovery request. Always reports the same neutral outcome
 * so this endpoint cannot be used to discover which emails have
 * accounts; rate-limit feedback is the one specific error surfaced.
 */
export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(requestPasswordResetAction, idleState);

  const fieldError = (name: string) => state.fieldErrors?.[name];

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="success" title={state.title ?? "Check your inbox"}>
          {state.message}
        </Alert>
        <div className="flex flex-col gap-3 text-sm text-ink-secondary">
          <p>
            Follow the link in the email to choose a new password. If it
            doesn&apos;t arrive within a few minutes, check your spam folder or
            try again once the rate-limit window has passed.
          </p>
          <Link href="/login" className="font-bold text-accent-strong hover:underline">
            Back to sign in →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Couldn't send email"}>
          {state.message}
        </Alert>
      ) : null}

      <Field
        label="Email address"
        htmlFor="email"
        error={fieldError("email")}
        hint="We'll send a password reset link to this address."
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

      <SubmitButton size="lg">Send reset link</SubmitButton>

      <p className="text-sm text-ink-secondary">
        Remembered it after all?{" "}
        <Link href="/login" className="font-bold text-accent-strong hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
