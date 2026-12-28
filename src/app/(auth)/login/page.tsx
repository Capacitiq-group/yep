import { Suspense } from "react";

import { Card } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata = {
  title: "Sign in",
  description: "Sign in to Yep and keep your story going.",
};

/**
 * The `next` destination comes from the query string (runtime data),
 * so the form streams in behind a Suspense boundary while the static
 * shell prerenders. The fallback renders the identical form without a
 * pre-filled destination — safe because the action validates `next`
 * server-side regardless.
 */
export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-h2 font-extrabold text-ink">
          Welcome back
        </h1>
        <p className="mt-2 text-ink-secondary">
          Sign in to continue your story where you left it.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <Suspense fallback={<LoginForm />}>
          <LoginFormWithNext searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}

async function LoginFormWithNext({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return <LoginForm nextPath={next} />;
}
