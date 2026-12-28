import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { io } from "next/cache";
import { EmptyState } from "@/components/ui/empty-state";
import { CirclePlay, LayoutTemplate, UserRound } from "lucide-react";

import { getProfile } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";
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
  title: appNavItems[0].title,
  description:
    "Your immediate personal progress space — today's scene and your next meaningful move.",
};

/**
 * Now Playing — the primary landing page after authentication. It will
 * carry Today's Scene, one next move, season context and immediate
 * progress once those modules ship. This release provides the honest
 * first-use experience: no invented activities, progress or goals.
 */
export default async function NowPlayingPage() {
  // Session-dependent content renders at request time (see layout io() note).
  await io();
  const user = await requireUser("/app/now");
  const profile = await getProfile(user.id);

  const firstName =
    (profile?.display_name ?? user.displayNameFallback ?? user.email ?? "there")
      .split(/\s+/)[0] ?? "there";

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <PageHeader
          title={appNavItems[0].title}
          description={appNavItems[0].subtitle}
        />

        {/* Featured: the honest Today's Scene empty state */}
        <Card tone="featured">
          <EmptyState
            icon={CirclePlay}
            title="Today&rsquo;s Scene will live here"
            body="Once you have a season in motion, Yep shows the one focused part of your journey you can actually do today — your next meaningful move, not a wall of tasks."
            action={
              <Link href="/app/templates" className={buttonStyles("primary", "md")}>
                <LayoutTemplate size={18} strokeWidth={2} aria-hidden="true" />
                Explore Templates
              </Link>
            }
            secondaryAction={
              <Link
                href="/app/seasons"
                className="text-sm font-bold text-accent-strong hover:underline"
              >
                About My Seasons &rarr;
              </Link>
            }
          />
        </Card>

        {/* Quiet setup card — real, useful, no fake progress */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <UserRound size={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-h3 font-bold text-ink">
                  Welcome, {firstName}.
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                  Make yourself at home while the product takes shape: set your
                  display name, time zone and preferences so Yep knows how to
                  greet you from day one.
                </p>
              </div>
            </div>
            <Link
              href="/app/myself"
              className={buttonStyles("secondary", "md", "shrink-0")}
            >
              Open Myself
            </Link>
          </div>
        </Card>
      </div>
    </Container>
  );
}
