import { Suspense } from "react";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PreviewVerificationForm } from "@/features/auth/components/preview-verification-form";
import { ResendVerificationForm } from "@/features/auth/components/resend-verification-form";
import { isPreviewAccessEnabled } from "@/lib/preview-access";
import { getSessionUser } from "@/server/auth/session";

export const metadata = {
  title: "Verify your email",
  description: "Verify your email address to activate your Yep account.",
};

/**
 * The email-verification hub. It renders the right state from the
 * query string (?status=success / ?status=error&reason=…) and the
 * session — all runtime data, so the body streams behind a Suspense
 * boundary whose fallback is the default instructions view.
 */
export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<VerifyEmailInstructions />}>
      <VerifyEmailBody searchParams={searchParams} />
    </Suspense>
  );
}

async function VerifyEmailBody({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const status = typeof params.status === "string" ? params.status : undefined;
  const reason = typeof params.reason === "string" ? params.reason : undefined;
  const defaultEmail = typeof params.email === "string" ? params.email : undefined;

  const user = await getSessionUser();

  // ── Success: link exchanged, session established ───────────────────
  if (status === "success" && user) {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="success" title="Email verified">
          Thanks — your email address is confirmed and your account is fully
          active. Welcome to Yep.
        </Alert>
        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-h3 font-bold text-ink">
            What happens next
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Product screens (onboarding, your first season, today&apos;s scene)
            arrive in upcoming stages. Your account is ready for them.
          </p>
          <Link
            href="/app"
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-accent-strong px-5 font-bold text-white transition-colors duration-200 ease-out-soft hover:bg-accent-strong-hover"
          >
            Continue into Yep
          </Link>
        </Card>
      </div>
    );
  }

  // ── Error states from the confirmation link ────────────────────────
  if (status === "error") {
    const reasonCopy: Record<string, { title: string; body: string }> = {
      expired: {
        title: "This link has expired",
        body: "Verification links are single-use and expire after a short validity window. Send a fresh one below and use it promptly.",
      },
      invalid: {
        title: "This link isn't valid",
        body: "The link looks incomplete or was already used. Send a fresh verification email below and click the newest link in your inbox.",
      },
      unconfigured: {
        title: "Service not configured",
        body: "This deployment doesn't have authentication configured yet. The operator needs to add the Supabase credentials (see README.md).",
      },
    };

    const copy = reason && reason in reasonCopy ? reasonCopy[reason] : reasonCopy.invalid;

    return (
      <div className="flex flex-col gap-6">
        <Alert variant="error" title={copy.title}>
          {copy.body}
        </Alert>
        {reason !== "unconfigured" ? (
          <Card className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Send a new verification email
            </h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Emails are rate-limited to a few per hour — wait a moment
              before retrying.
            </p>
            <div className="mt-5">
              <ResendVerificationForm defaultEmail={defaultEmail} />
            </div>
          </Card>
        ) : null}
      </div>
    );
  }

  // ── Preview verification (Stage 07, Part A) ────────────────────────
  // Only in the authorised preview environment: the account is a real,
  // already-confirmed Supabase Auth user; this step is the clearly
  // labelled simulation (any six digits). In production this branch
  // never renders and the email-link flow below applies unchanged.
  if (isPreviewAccessEnabled() && user) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Badge variant="info">Preview environment</Badge>
          <h1 className="mt-4 font-display text-h2 font-extrabold text-ink">
            One quick step, {user.displayNameFallback ?? "there"}
          </h1>
          <p className="mt-2 text-ink-secondary">
            This preview deployment skips real email delivery. Your account
            is already active — enter any six digits below to continue into
            Yep. Production keeps genuine email verification.
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          <PreviewVerificationForm />
        </Card>

        <p className="text-xs leading-relaxed text-ink-muted">
          Already finished this step before? You can skip it —{" "}
          <Link href="/login" className="font-bold text-accent-strong hover:underline">
            sign in directly
          </Link>
          .
        </p>
      </div>
    );
  }

  // ── Signed in and already verified ──────────────────────────────────
  if (user?.emailConfirmed) {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="success" title="Email already verified">
          This account&apos;s email address is confirmed. Nothing more to do
          here.
        </Alert>
        <Link href="/app" className="self-start font-bold text-accent-strong hover:underline">
          Continue into Yep →
        </Link>
      </div>
    );
  }

  // ── Default: instructions (freshly registered, not yet verified) ───
  return <VerifyEmailInstructions defaultEmail={defaultEmail ?? user?.email ?? undefined} />;
}

function VerifyEmailInstructions({ defaultEmail }: { defaultEmail?: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Badge variant="accent">Almost there</Badge>
        <h1 className="mt-4 font-display text-h2 font-extrabold text-ink">
          Check your inbox
        </h1>
        <p className="mt-2 text-ink-secondary">
          We&apos;ve sent a verification link to the email address you
          registered with. Click it to activate your account — links expire
          after a short validity window.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <ol className="flex flex-col gap-3 text-sm leading-relaxed text-ink-secondary" role="list">
          <li className="flex gap-3">
            <span aria-hidden="true" className="font-display font-extrabold text-accent-strong">1.</span>
            Open the email from Yep and click <strong className="text-ink">Verify email</strong>.
          </li>
          <li className="flex gap-3">
            <span aria-hidden="true" className="font-display font-extrabold text-accent-strong">2.</span>
            You&apos;ll land back here with your account activated.
          </li>
          <li className="flex gap-3">
            <span aria-hidden="true" className="font-display font-extrabold text-accent-strong">3.</span>
            Didn&apos;t get it? Check spam, or send a new one below.
          </li>
        </ol>

        <div className="mt-6 border-t border-border pt-6">
          <ResendVerificationForm defaultEmail={defaultEmail} />
        </div>
      </Card>
    </div>
  );
}
