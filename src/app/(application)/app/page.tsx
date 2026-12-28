import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { getProfile } from "@/server/auth/profile-service";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { requireUser } from "@/server/auth/session";
import { countries } from "@/lib/validation/profile";

export const metadata = {
  title: "Your story",
  description: "Your Yep application home.",
};

/**
 * Application home for the signed-in user. Deliberately NOT a
 * dashboard: it confirms who is signed in, their account state and
 * the honest scope of this release. Product modules join in their own
 * stages (see docs/ARCHITECTURE.md).
 */
export default async function AppHomePage() {
  const user = await requireUser("/app");
  const profile = await getProfile(user.id);

  const avatarUrl = profile?.avatar_url
    ? await getAvatarSignedUrl(user.id, profile.avatar_url)
    : null;

  const firstName =
    (profile?.display_name ?? user.displayNameFallback ?? user.email ?? "there")
      .split(/\s+/)[0] ?? "there";

  const countryName =
    profile?.country
      ? countries.find((c) => c.code === profile.country)?.name ?? profile.country
      : null;

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en", {
        year: "numeric",
        month: "long",
      })
    : null;

  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        {/* Greeting card */}
        <Card className="p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-muted">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed private URL, not a public static asset
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span aria-hidden="true" className="font-display text-xl font-extrabold text-ink-secondary">
                  {firstName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-h2 font-extrabold text-ink">
                Welcome, {firstName}.
              </h1>
              <p className="mt-1 text-ink-secondary">
                Your account is active and your story belongs to you.
              </p>
            </div>
          </div>
        </Card>

        {/* Account state */}
        <Card>
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-h3 font-bold text-ink">
                Account
              </h2>
              <Badge variant="positive">Active</Badge>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Email
                </dt>
                <dd className="mt-1 break-words text-sm font-semibold text-ink">
                  {user.email ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Email verified
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {user.emailConfirmed ? "Yes" : "Not yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Time zone
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {profile?.timezone ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Country
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {countryName ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Member since
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {memberSince ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Display name
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {profile?.display_name ?? "Not set yet"}
                </dd>
              </div>
            </dl>
            {user.emailConfirmed === false ? (
              <div className="mt-5 rounded-lg border border-accent-border bg-accent-soft px-4 py-3 text-sm text-ink">
                Verify your email to keep the account fully active.{" "}
                <Link href="/verify-email" className="font-bold text-accent-strong hover:underline">
                  Verification options →
                </Link>
              </div>
            ) : null}
          </div>
        </Card>

        {/* Honest scope + quick actions */}
        <Card className="bg-accent-soft">
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Your first season is on its way
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              Onboarding, the template library and Today&apos;s Scene arrive in
              upcoming stages. Right now you can make yourself at home: set
              your profile, time zone and preferences so the product knows how
              to greet you from day one.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/app/settings" className={buttonStyles("primary", "md")}>
                Profile &amp; settings
              </Link>
              <Link href="/" className="text-sm font-bold text-accent-strong hover:underline">
                Back to the introduction
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </Container>
  );
}
