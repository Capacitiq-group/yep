"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { passwordRequirements } from "@/lib/validation/auth";
import { updatePasswordAction } from "@/server/auth/actions";

/**
 * New-password form, reached through a validated recovery session.
 * The proxy guarantees a session exists before this page renders; the
 * server action re-checks (expired mid-flow is handled gracefully).
 */
export function ResetPasswordForm() {
  const [state, formAction] = useActionState(updatePasswordAction, idleState);

  const fieldError = (name: string) => state.fieldErrors?.[name];

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="success" title={state.title ?? "Password updated"}>
          {state.message}
        </Alert>
        <Link href="/app/now" className="self-start font-bold text-accent-strong hover:underline">
          Continue into Yep →
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Couldn't update password"}>
          {state.message}
        </Alert>
      ) : null}

      <div className="rounded-lg border border-border bg-surface-muted px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Password requirements
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {passwordRequirements.map((requirement) => (
            <li key={requirement.label} className="flex items-center gap-2 text-sm text-ink-secondary">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent-strong" />
              {requirement.label}
            </li>
          ))}
        </ul>
      </div>

      <Field
        label="New password"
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
        label="Confirm new password"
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

      <SubmitButton size="lg">Set new password</SubmitButton>
    </form>
  );
}
