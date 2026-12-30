import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Hammer,
  Hourglass,
  Map,
  NotebookPen,
} from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { appNavItems } from "@/config/navigation";
import { SceneCard } from "@/features/today/components/scene-card";
import { WelcomeBanner } from "@/features/today/components/welcome-banner";
import { resolveNowWelcomeParam, type NowWelcomeKind } from "@/lib/first-run";
import { ActivityCard } from "@/features/seasons/components/activity-card";
import { getSeasonCategory } from "@/features/seasons/types";
import { WorldExperience } from "@/features/world/components/world-experience";
import { formatSceneHeading, formatShortDate } from "@/lib/utils/dates";
import { getNowPlayingData } from "@/server/seasons/now-playing";
import { getWorldData } from "@/server/seasons/world";
import { getProfile } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export const metadata = {
  title: appNavItems[0].title,
  description:
    "Your daily progress space — today's Scene, your active Seasons, and what's waiting.",
};

/**
 * Now Playing (Stage 07 §16, Stage 08 §6, Stage 09) — the daily progress space.
 *
 * Stage 09 makes it an immersive world: the environment is the primary
 * experience — a real 3D place built from the ACTIVE Season's real
 * records, where milestones are destinations, open activities are
 * objects on the path, and the Waiting Shore holds what's out of your
 * hands. Selecting anything opens contextual panels wired to the same
 * systems as everywhere else (outcomes, Detour, Waiting Room). The
 * page below the world keeps the honest supporting sections
 * (Scene, lists, gentle proof) so nothing regressed and nothing
 * depends on WebGL being available.
 *
 * Answers the five honest questions (what am I working towards, what
 * matters today, what can I realistically do, what progress have I
 * made, what is waiting) from real records only, with capped lists so
 * the page stays calm. Overdue items are presented without shame;
 * Waiting Room items never count as overdue; gentle-consistency
 * indicators replace any streak mechanic (§24).
 *
 * Stage 08: a Season activation lands here with a `?welcome=` banner
 * (`first-season` | `new-season` | `template-season`). The banner only
 * describes what actually exists — if the Season isn't visible, the
 * copy stays generic and honest.
 */
export default async function NowPlayingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/app/now");
  const params = await searchParams;
  const profile = await getProfile(user.id);
  const firstName =
    (profile?.display_name ?? user.displayNameFallback ?? user.email ?? "there")
      .split(/\s+/)[0] ?? "there";

  const data = await getNowPlayingData(user.id, profile?.timezone);
  const world = await getWorldData(user.id, profile?.timezone);

  const welcomeKind: NowWelcomeKind | null = resolveNowWelcomeParam(params.welcome);

  const hasActiveSeasons = data.activeSeasons.length > 0;

  const waitingByActivity: Record<
    string,
    { reason: string; involved: string | null; expectedFollowUp: string | null }
  > = {};
  for (const entry of data.waiting) {
    waitingByActivity[entry.activity.id] = {
      reason: entry.reason,
      involved: entry.involved,
      expectedFollowUp: entry.expectedFollowUp,
    };
  }
  const latestOutcomeRecord: Record<
    string,
    { outcome: string; note: string | null; achieved: string | null; remaining: string | null }
  > = {};
  for (const [activityId, note] of data.recentOutcomeNotes.entries()) {
    latestOutcomeRecord[activityId] = { outcome: "done", note, achieved: null, remaining: null };
  }
  const milestonesBySeason: Record<string, Array<{ id: string; title: string }>> = {};
  for (const milestone of data.milestones) {
    const list = milestonesBySeason[milestone.seasonId] ?? [];
    list.push({ id: milestone.id, title: milestone.title });
    milestonesBySeason[milestone.seasonId] = list;
  }

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <PageHeader
          title={appNavItems[0].title}
          description={`Welcome back, ${firstName}. ${appNavItems[0].subtitle}`}
        />

        {/* ── Stage 08 welcome (after a Season activation) ── */}

        {welcomeKind ? (

          <WelcomeBanner

            kind={welcomeKind}

            seasonTitle={data.activeSeasons[0]?.title ?? null}

          />

        ) : null}

        {/* ── Your world — the immersive environment (Stage 09) ───── */}
        <section aria-labelledby="world-heading" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="world-heading" className="font-display text-h3 font-bold text-ink">
              Your world, right now
            </h2>
            <p className="text-sm text-ink-secondary">
              Where you are, what&apos;s ahead, and what&apos;s waiting — the honest map.
            </p>
          </div>
          <WorldExperience data={world} />
        </section>

        {/* ── Today's Scene ──────────────────────────────────────────── */}
        <SceneCard
          today={data.today}
          todayHeading={formatSceneHeading(data.today)}
          scene={data.scene}
          todays={data.todays}
          seasons={data.activeSeasons.map((season) => ({ id: season.id, title: season.title }))}
          milestonesBySeason={milestonesBySeason}
          milestones={data.milestones.map((milestone) => ({ ...milestone }))}
          waitingByActivity={waitingByActivity}
          latestOutcomes={latestOutcomeRecord}
          allActivities={[...data.todays, ...data.upcoming, ...data.overdue]}
        />

        {!hasActiveSeasons ? (
          <Card tone="quiet" className="p-6">
            <EmptyState
              icon={Map}
              title="Nothing in motion yet"
              body="Now Playing becomes truly yours the moment a Season is in motion. Start one from a template, or build your own in a couple of minutes — milestones optional, dates optional."
              action={
                <Link href="/app/seasons/new" className={buttonStyles("primary", "md")}>
                  Start a Season
                </Link>
              }
              secondaryAction={
                <Link href="/app/templates" className="text-sm font-bold text-accent-strong hover:underline">
                  Browse templates first &rarr;
                </Link>
              }
            />
          </Card>
        ) : null}

        {/* ── Active Seasons ─────────────────────────────────────────── */}
        {hasActiveSeasons ? (
          <section aria-labelledby="active-seasons-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="active-seasons-heading" className="font-display text-h3 font-bold text-ink">
                What you&apos;re working towards
              </h2>
              <Link href="/app/seasons" className="text-sm font-bold text-accent-strong hover:underline">
                All Seasons &rarr;
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.activeSeasons.map((season) => {
                const category = getSeasonCategory(season.category);
                return (
                  <Card key={season.id} interactive className="flex flex-col p-5">
                    <Badge variant="info" className="w-fit gap-1.5">
                      <category.icon size={13} strokeWidth={2} aria-hidden="true" />
                      {season.category === "custom" && season.customCategory ? season.customCategory : category.name}
                    </Badge>
                    <h3 className="mt-3 font-display text-lg font-bold text-ink">
                      <Link href={`/app/seasons/${season.id}`} className="hover:underline">
                        {season.title}
                      </Link>
                    </h3>
                    {season.targetDate ? (
                      <p className="mt-1 text-xs text-ink-muted">
                        aiming for {formatShortDate(season.targetDate, data.today)} — gently
                      </p>
                    ) : null}
                    <div className="mt-auto pt-4">
                      <Link
                        href={`/app/seasons/${season.id}`}
                        className="inline-flex items-center gap-2 text-sm font-bold text-accent-strong hover:underline"
                      >
                        Open Season
                        <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* ── Overdue — calm, honest, no shame ───────────────────────── */}
        {data.overdue.length > 0 ? (
          <section aria-labelledby="overdue-heading" className="flex flex-col gap-4">
            <div>
              <h2 id="overdue-heading" className="font-display text-h3 font-bold text-ink">
                Slipped past their date
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Dates guide; they never judge. Pick one up, take a smaller step, or let it go —
                your call, always.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {data.overdue.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  milestones={data.milestones.filter((m) => m.seasonId === activity.seasonId).map((m) => ({ id: m.id, title: m.title }))}
                  today={data.today}
                  waiting={waitingByActivity[activity.id]}
                  latestOutcome={latestOutcomeRecord[activity.id] ?? null}
                  detourChildren={[]}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* ── Upcoming ───────────────────────────────────────────────── */}
        {data.upcoming.length > 0 ? (
          <section aria-labelledby="upcoming-heading" className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <CalendarClock size={18} strokeWidth={2} className="text-ink-secondary" aria-hidden="true" />
              <h2 id="upcoming-heading" className="font-display text-h3 font-bold text-ink">
                Coming up this week
              </h2>
            </div>
            <div className="flex flex-col gap-2">
              {data.upcoming.map((activity) => (
                <div key={activity.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3">
                  <span className="min-w-0 flex-1 text-sm font-bold text-ink">{activity.title}</span>
                  <Badge variant="neutral">
                    {formatShortDate(activity.dueDate ?? data.today, data.today)}
                  </Badge>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* ── Waiting Room ───────────────────────────────────────────── */}
        {data.waiting.length > 0 ? (
          <section aria-labelledby="waiting-heading" className="flex flex-col gap-4">
            <div>
              <h2 id="waiting-heading" className="font-display text-h3 font-bold text-ink">
                The Waiting Room
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Out of your hands, on the record, never counted against you.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {data.waiting.map((entry) => (
                <div key={entry.activity.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-sky-border bg-sky-soft px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink">{entry.activity.title}</p>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      Waiting: {entry.reason}
                      {entry.involved ? ` — ${entry.involved}` : ""}
                      {entry.expectedFollowUp ? ` · follow up ${formatShortDate(entry.expectedFollowUp, data.today)}` : ""}
                    </p>
                  </div>
                  <Hourglass size={16} strokeWidth={2} className="shrink-0 text-ink-secondary" aria-hidden="true" />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* ── Recently completed ─────────────────────────────────────── */}
        {data.recentlyCompleted.length > 0 ? (
          <section aria-labelledby="recent-heading" className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <NotebookPen size={18} strokeWidth={2} className="text-ink-secondary" aria-hidden="true" />
              <h2 id="recent-heading" className="font-display text-h3 font-bold text-ink">
                Recently completed
              </h2>
            </div>
            <div className="flex flex-col gap-2">
              {data.recentlyCompleted.map((entry) => (
                <div key={entry.activity.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink-secondary line-through">{entry.activity.title}</p>
                    {data.recentOutcomeNotes.get(entry.activity.id) ? (
                      <p className="mt-0.5 text-xs text-ink-muted">{data.recentOutcomeNotes.get(entry.activity.id)}</p>
                    ) : null}
                  </div>
                  <Badge variant="positive">{entry.outcomeLabel}</Badge>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* ── Graceful consistency (§24) ─────────────────────────────── */}
        <section aria-labelledby="gentle-heading">
          <Card tone="quiet" className="p-6">
            <h2 id="gentle-heading" className="font-display text-h3 font-bold text-ink">
              Your proof, gently
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
              Returning counts as much as streaking. Here&apos;s what your records honestly show —
              no streaks, no percentages, no pressure.
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-surface p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-muted">Outcomes this week</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-ink">{data.gentle.activitiesCompletedThisWeek}</dd>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-muted">Scenes touched</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-ink">{data.gentle.returnedDaysThisWeek}</dd>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-muted">Milestones reached</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-ink">{data.gentle.milestonesReachedAllTime}</dd>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-ink-muted">Seasons in motion</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-ink">{data.gentle.activeSeasonCount}</dd>
              </div>
            </dl>
            {data.gentle.resumedThisWeek > 0 ? (
              <p className="mt-4 text-sm text-ink-secondary">
                And you picked a paused Season back up this week — that&apos;s the hardest kind of
                progress there is.
              </p>
            ) : null}
          </Card>
        </section>

        {/* ── Quick actions ──────────────────────────────────────────── */}
        <section aria-labelledby="quick-heading" className="flex flex-col gap-3">
          <h2 id="quick-heading" className="font-display text-h3 font-bold text-ink">
            Quick actions
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Link
              href="/app/episode"
              className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 transition-[box-shadow,translate] duration-(--duration-standard) ease-out-soft hover:-translate-y-0.5 hover:shadow-lift"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <CalendarClock size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">Weekly Episode Review</p>
                <p className="text-xs text-ink-muted">Look back at this week, honestly.</p>
              </div>
            </Link>
            <Link
              href="/app/story"
              className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 transition-[box-shadow,translate] duration-(--duration-standard) ease-out-soft hover:-translate-y-0.5 hover:shadow-lift"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">My Story</p>
                <p className="text-xs text-ink-muted">The Timeline of Proof.</p>
              </div>
            </Link>
            <Link
              href="/app/seasons/new"
              className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 transition-[box-shadow,translate] duration-(--duration-standard) ease-out-soft hover:-translate-y-0.5 hover:shadow-lift"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <Hammer size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">Start a Season</p>
                <p className="text-xs text-ink-muted">Template or build-your-own.</p>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </Container>
  );
}
