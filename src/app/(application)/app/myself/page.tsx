import Link from "next/link";
import { io } from "next/cache";

import { PageHeader } from "@/components/layout/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Divider } from "@/components/ui/divider";
import { buttonStyles } from "@/components/ui/button";
import {
  CreditCard,
  Download,
  LifeBuoy,
  Shield,
  UserRound,
  Bell,
} from "lucide-react";

import { appNavItems } from "@/config/navigation";
import { formatUserDate } from "@/features/settings/experience";
import { AvatarUpload } from "@/features/settings/components/avatar-upload";
import { AppearanceForm } from "@/features/settings/components/appearance-form";
import { NotificationsForm } from "@/features/settings/components/notifications-form";
import { DeleteAccountControl } from "@/features/settings/components/delete-account-control";
import { ProfileForm } from "@/features/settings/components/profile-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getTimezoneList } from "@/lib/validation/profile";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { getPreferences, getProfile } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";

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

/**
 * Myself — the user's personal area: identity, the way Yep presents
 * itself, notifications, privacy, and account management.
 *
 * Reuses the Stage 02 profile, avatar and preference systems directly
 * (no duplicated profile logic). Sections without product features yet
 * (subscription, Help Centre) are presented honestly as reserved, never
 * as working controls. Section anchors (#profile, #experience, …) keep
 * deep links from the sidebar account menu working.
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

  const dateStyle = preferences?.date_style ?? "day_month_year";
  const memberSince = profile?.created_at
    ? formatUserDate(profile.created_at, dateStyle)
    : null;
  const promptsOn = preferences?.informational_prompts ?? true;

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <PageHeader
          title={appNavItems[4].title}
          description={appNavItems[4].subtitle}
        />

        {/* Personal information */}
        <Card>
          <div id="profile" className="scroll-mt-24 p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <UserRound size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                Personal information
              </h2>
            </div>
            <p className="mt-3 text-sm text-ink-secondary">
              Your identity and locale across Yep. Everything here stays
              private to your account.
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
                  bio: profile?.bio ?? null,
                  timezone: profile?.timezone ?? "UTC",
                  country: profile?.country ?? null,
                  preferred_language: profile?.preferred_language ?? "en",
                }}
                timezones={timezones}
              />
            </div>
          </div>
        </Card>

        {/* Appearance & experience */}
        <Card>
          <div id="experience" className="scroll-mt-24 p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Appearance &amp; experience
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              How Yep looks and feels — light or dark, how much room content
              gets, how dates read, where you land, and whether you want
              encouragement and hints along the way. Each choice is saved to
              your account and applied everywhere you sign in.
            </p>
            <div className="mt-6">
              <AppearanceForm
                preferences={{
                  theme: preferences?.theme ?? "system",
                  reduced_motion: preferences?.reduced_motion ?? false,
                  density: preferences?.density ?? "spacious",
                  date_style: preferences?.date_style ?? "day_month_year",
                  default_landing: preferences?.default_landing ?? "now",
                  motivational_messages:
                    preferences?.motivational_messages ?? true,
                  informational_prompts:
                    preferences?.informational_prompts ?? true,
                }}
              />
            </div>
          </div>
        </Card>

        {/* Notifications */}
        <Card>
          <div id="notifications" className="scroll-mt-24 p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <Bell size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                Notifications
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              Reminders and rhythm. Email and push delivery arrive with a
              later stage — nothing here pretends to control channels that
              don&rsquo;t exist yet.
            </p>
            <div className="mt-6">
              <NotificationsForm
                preferences={{
                  remindersEnabled: reminderSettings.enabled ?? false,
                  scheduling_style: preferences?.scheduling_style ?? null,
                  weekly_review_day: preferences?.weekly_review_day ?? null,
                }}
              />
            </div>
          </div>
        </Card>

        {/* Privacy & my data */}
        <Card>
          <div id="privacy" className="scroll-mt-24 p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <Shield size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                Privacy &amp; my data
              </h2>
            </div>
            <div className="mt-4 flex flex-col gap-3 text-sm leading-relaxed text-ink-secondary">
              <p>
                What&rsquo;s yours stays yours. Your profile, templates,
                Seasons, progress records and reviews are protected with
                row-level security — every read and write is scoped to your
                own account, and nothing is public unless you choose to
                share it.
              </p>
              <p>
                Who can see things: only you. There are no public profiles,
                feeds or follower features in Yep today, and no third-party
                data sharing. Your avatar lives in a private storage bucket
                and is only ever served to you as a short-lived link.
              </p>
              <p>
                Take your data with you any time: the export below is a
                complete JSON snapshot of everything Yep holds for this
                account — profile, preferences, favourites, personalised
                template copies and Seasons.
              </p>
            </div>
            <div className="mt-5">
              <a
                href="/api/my/data"
                className={buttonStyles("secondary", "md")}
                data-testid="export-data-link"
              >
                <Download size={16} strokeWidth={2.25} aria-hidden="true" />
                Export my data (JSON)
              </a>
            </div>
            <Divider className="my-6" />
            <p className="text-xs leading-relaxed text-ink-muted">
              Password changes are handled securely through sign-in — see the
              forgot-password flow. Deeper privacy controls (per-item
              visibility) arrive with features that could make data visible
              to others.
            </p>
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

        {/* Account */}
        <Card>
          <div id="account" className="scroll-mt-24 p-6 sm:p-8">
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
                  Account status
                </dt>
                <dd className="mt-1">
                  <Badge variant={profile?.account_status === "active" ? "positive" : "neutral"}>
                    {profile?.account_status ?? "unknown"}
                  </Badge>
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
            {user.emailConfirmed === false && promptsOn ? (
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

            <Divider className="my-6" />

            <p className="data-label">Sign out</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              End this session on this device. Your data stays safely on your
              account for next time.
            </p>
            <div className="mt-4">
              <SignOutButton variant="secondary" size="md" />
            </div>

            <Divider className="my-6" />

            <p className="data-label text-danger">Danger zone</p>
            <div className="mt-3">
              <DeleteAccountControl email={user.email} />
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
