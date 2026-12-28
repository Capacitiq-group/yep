import { Suspense } from "react";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your Yep account.",
};

/**
 * `reason=expired|missing` arrives when a recovery link failed at
 * /auth/confirm. The page states what happened plainly and offers the
 * way forward — never a raw vendor error. The query string is runtime
 * data, so the body streams behind a Suspense boundary.
 */
export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-h2 font-extrabold text-ink">
          Reset your password
        </h1>
        <p className="mt-2 text-ink-secondary">
          Enter the email address on your account and we&apos;ll send you a
          reset link.
        </p>
      </div>

      <Suspense fallback={<ForgotPasswordBody expired={false} />}>
        <ForgotPasswordBodyWithReason searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ForgotPasswordBodyWithReason({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const reason = typeof params.reason === "string" ? params.reason : undefined;
  const expired = reason === "expired" || reason === "missing";
  return <ForgotPasswordBody expired={expired} />;
}

function ForgotPasswordBody({ expired }: { expired: boolean }) {
  return (
    <>
      {expired ? (
        <Alert variant="error" title="That reset link has expired">
          Password reset links are single-use and expire after a short
          validity window. Request a fresh link below — it&apos;ll arrive in a
          few seconds.
        </Alert>
      ) : null}
      <Card className="p-6 sm:p-8">
        <ForgotPasswordForm />
      </Card>
    </>
  );
}
