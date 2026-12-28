"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { resendVerificationAction } from "@/server/auth/actions";

/**
 * Resend the signup verification email. Subject to the platform's
 * email rate limits; the outcome copy never confirms whether the
 * address has an account.
 */
export function ResendVerificationForm({ defaultEmail }: { defaultEmail?: string }) {
  const [state, formAction] = useActionState(resendVerificationAction, idleState);

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {state.status === "success" ? (
        <Alert variant="success" title={state.title ?? "Verification email"}>
          {state.message}
        </Alert>
      ) : null}
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Couldn't send email"}>
          {state.message}
        </Alert>
      ) : null}

      <Field
        label="Email address"
        htmlFor="resend-email"
        error={fieldError("email")}
        hint="The address you registered with."
      >
        <Input
          id="resend-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={defaultEmail}
          placeholder="you@example.com"
          invalid={Boolean(fieldError("email"))}
        />
      </Field>

      <SubmitButton variant="secondary">Resend verification email</SubmitButton>
    </form>
  );
}
