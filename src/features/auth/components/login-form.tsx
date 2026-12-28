"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { loginAction } from "@/server/auth/actions";

/**
 * Login form. Generic failure copy — the screen never reveals whether
 * an arbitrary email has an account. Sessions persist through secure,
 * httpOnly cookies maintained by the server; no "remember me" switch
 * is faked here.
 */
export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [state, formAction] = useActionState(loginAction, idleState);

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={nextPath ?? ""} />

      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Couldn't sign you in"}>
          {state.message}
          {state.suggestVerification ? (
            <p className="mt-2">
              <Link href="/verify-email" className="font-bold text-accent-strong hover:underline">
                Verify your email →
              </Link>
            </p>
          ) : null}
        </Alert>
      ) : null}

      <Field label="Email address" htmlFor="email" error={fieldError("email")}>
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

      <Field label="Password" htmlFor="password" error={fieldError("password")}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="Your password"
          invalid={Boolean(fieldError("password"))}
        />
      </Field>

      <div className="flex items-center justify-between gap-3">
        <Link href="/forgot-password" className="text-sm font-bold text-accent-strong hover:underline">
          Forgot password?
        </Link>
      </div>

      <SubmitButton size="lg">Sign in</SubmitButton>

      <p className="text-sm text-ink-secondary">
        New to Yep?{" "}
        <Link href="/register" className="font-bold text-accent-strong hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
