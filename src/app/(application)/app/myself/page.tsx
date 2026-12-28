import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { io } from "next/cache";
import { AvatarUpload } from "@/features/settings/components/avatar-upload";
import { PreferencesForm } from "@/features/settings/components/preferences-form";
import { ProfileForm } from "@/features/settings/components/profile-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getTimezoneList } from "@/lib/validation/profile";
import { getPreferences, getProfile } from "@/server/auth/profile-service";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { requireUser } from "@/server/auth/session";
import { CreditCard, LifeBuoy, Shield } from "lucide-react";

import { appNavItems } from "@/config/navigation";

/**
 * The guarded layout reads the session (and supabase-js consults token
 * expiry via Date.now()), so navigations into this segment may block
 * while the session check streams. Opting this page out of instant-
 * navigation validation per the official Cache Components migration
 * guide — adopting `use cache: private` session reads is future work.
 */
export const instant = false;

export const metadata = {
  title: appNavItems[4].title,
  description:
    "Your profile, preferences, appearance and account — everything that is yours.",
};

const memberSinceFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "long",
});

/**
 * Myself — the user's personal account and settings destination.
 *
 * Reuses the Stage 02 profile, avatar and preference systems directly
 * (no duplicated profile logic). Sections without product features yet
 * (subscription, deeper security, Help Centre) are presented honestly
 * as reserved, never as working controls.
 */
export default async function MyselfPage() {
  // Session-dependent content renders at request time (see layout io() note).
  await io();
  const user = await requireUser("/app/myself");
  const profile = await getProfile(user.id);
  const preferences = await getPreferences(user.id);
  const avatarUrl = profile?.avatar_url
    ? await getAvatarSignedUrl(user.id, profile.avatar_url)
    : null;
  const timezones = getTimezoneList();

  const reminderSettings = (preferences?.reminder_settings ?? {}) as {
    enabled?: boolean;
  };

  const memberSince = profile?.created_at
    ? memberSinceFormatter.format(new Date(profile.created_at))
    : null;

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <PageHeader
          title={appNavItems[4].title}
          description={appNavItems[4].subtitle}
        />

        {/* Account details */}
        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">Account</h2>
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
                <dd className="mt-1">
                  <Badge variant={user.emailConfirmed ? "positive" : "accent"}>
                    {user.emailConfirmed ? "Verified" : "Not yet"}
                  </Badge>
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
                  Time zone
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ink">
                  {profile?.timezone ?? "—"}
                </dd>
              </div>
            </dl>
            {user.emailConfirmed === false ? (
              <div className="mt-5 rounded-lg border border-accent-border bg-accent-soft px-4 py-3 text-sm text-ink">
                Verify your email to keep the account fully active.{" "}
                <Link
                  href="/verify-email"
                  className="font-bold text-accent-strong hover:underline"
                >
                  Verification options &rarr;
                </Link>
              </div>
            ) : null}
          </div>
        </Card>

        {/* Profile (Stage 02 systems, reused) */}
        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">Profile</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Your identity and locale across Yep.
            </p>
            <div className="mt-5">
              <AvatarUpload
                userId={user.id}
                previewUrl={avatarUrl}
                displayName={profile?.display_name ?? user.displayNameFallback}
              />
            </div>
            <div className="mt-6">
              <ProfileForm
                profile={{
                  display_name: profile?.display_name ?? null,
                  username: profile?.username ?? null,
                  timezone: profile?.timezone ?? "UTC",
                  country: profile?.country ?? null,
                  preferred_language: profile?.preferred_language ?? "en",
                }}
                timezones={timezones}
              />
            </div>
          </div>
        </Card>

        {/* Preferences (appearance, reminders, motion) */}
        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Preferences
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Appearance, reminders and how the app should feel — including
              notification settings for reminders.
            </p>
            <div className="mt-6">
              <PreferencesForm
                preferences={{
                  theme: preferences?.theme ?? "system",
                  scheduling_style: preferences?.scheduling_style ?? null,
                  weekly_review_day: preferences?.weekly_review_day ?? null,
                  reduced_motion: preferences?.reduced_motion ?? false,
                  remindersEnabled: reminderSettings.enabled ?? false,
                }}
              />
            </div>
          </div>
        </Card>

        {/* Subscription — honest reserved state */}
        <Card>
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <CreditCard size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                Subscription
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Plans, AI credits and billing arrive in a later stage. There is
              nothing to pay today and no card is stored — this section will
              show your plan and credit balance once subscriptions ship.
            </p>
          </div>
        </Card>

        {/* Privacy & security */}
        <Card>
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <Shield size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                Privacy &amp; security
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Your records are private by default and protected with
              row-level security — nothing is public unless you choose to
              share it. Password changes and data export arrive in a later
              stage.
            </p>
            <div className="mt-5">
              <SignOutButton variant="secondary" size="md" />
            </div>
          </div>
        </Card>

        {/* Help & support — honest reserved entry point */}
        <Card>
          <div id="help" className="scroll-mt-24 p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <LifeBuoy size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                Help &amp; support
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              The Help Centre and support tickets are on the roadmap and will
              live here. Until then this entry point stays honest: it does not
              pretend to offer tickets it cannot handle yet.
            </p>
          </div>
        </Card>
      </div>
    </Container>
  );
}
