import Link from "next/link";
import { BookOpen, CalendarClock } from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { WeeklyReviewForm } from "@/features/weekly-review/components/weekly-review-form";
import { getProfile } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";
import { addDays, formatSceneHeading, todayInTimeZone, weekStartOf } from "@/lib/utils/dates";
import { getWeekStats, getWeeklyReview, listRecentReviews } from "@/server/seasons/reviews";

export const instant = false;

export const metadata = {
  title: "Weekly Episode Review",
  description: "A Week is an Episode — look back at it honestly, and choose the next focus.",
};

/**
 * Weekly Episode Review (Stage 07 §22). A Week is an Episode. The
 * stats are computed from the user's REAL records (outcomes, waiting
 * entries, plot twists, milestones, completed seasons) — never
 * fabricated; the reflections are the user's own words. A week with
 * very little progress still gets a useful, calm review.
 */
export default async function EpisodePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/app/episode");
  const profile = await getProfile(user.id);
  const today = todayInTimeZone(profile?.timezone);
  const query = await searchParams;

  // ?week=YYYY-MM-DD may select a past Episode; anything in the future
  // or invalid falls back to the current week.
  const requested = typeof query.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.week) ? query.week : undefined;
  const currentWeekStart = weekStartOf(today);
  const weekStart = requested && requested <= currentWeekStart ? weekStartOf(requested) : currentWeekStart;
  const weekEnd = addDays(weekStart, 6);

  const [stats, review, recentReviews] = await Promise.all([
    getWeekStats(user.id, weekStart),
    getWeeklyReview(user.id, weekStart),
    listRecentReviews(user.id),
  ]);

  const totalOutcomes = stats.completed.length + stats.couldnt.length + stats.partial.length;

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <PageHeader
          title="Weekly Episode Review"
          description="A Week is an Episode. Look back at what actually happened — however much or little — and choose what matters next."
          action={
            weekStart !== currentWeekStart ? (
              <Link href="/app/episode" className="text-sm font-bold text-accent-strong hover:underline">
                Back to this week &rarr;
              </Link>
            ) : null
          }
        />

        <Card tone="quiet" className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <CalendarClock size={16} strokeWidth={2} aria-hidden="true" />
            Episode of {formatSceneHeading(weekStart).replace(/,.*/, "")} – {formatSceneHeading(weekEnd).replace(/,.*/, "")}
          </p>
          {recentReviews.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">Past episodes</span>
              {recentReviews
                .filter((entry) => entry.weekStart !== weekStart)
                .slice(0, 4)
                .map((entry) => (
                  <Link
                    key={entry.id}
                    href={`/app/episode?week=${entry.weekStart}`}
                    className="rounded-pill border border-border bg-surface px-3 py-1 text-xs font-bold text-ink-secondary transition-colors duration-(--duration-standard) ease-out-soft hover:border-border-strong hover:text-ink"
                  >
                    {formatSceneHeading(entry.weekStart).split(",")[1]?.trim() ?? entry.weekStart}
                  </Link>
                ))}
            </div>
          ) : null}
        </Card>

        {/* ── The honest record of the week ─────────────────────────── */}
        <section aria-labelledby="week-record-heading" className="flex flex-col gap-4">
          <h2 id="week-record-heading" className="font-display text-h3 font-bold text-ink">
            The record
          </h2>
          {totalOutcomes === 0 &&
          stats.waitingStarted.length === 0 &&
          stats.plotTwists.length === 0 &&
          stats.milestonesReached.length === 0 &&
          stats.seasonsCompleted.length === 0 ? (
            <Card tone="featured">
              <EmptyState
                icon={BookOpen}
                title="No recorded activity this week"
                body="That's not a failure — it's a fact. Weeks like this are exactly why Yep doesn't do streaks. Write one calm sentence below about what you want next, and move on lightly."
              />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <StatCard
                title="Completed"
                tone="positive"
                count={stats.completed.length}
                items={stats.completed.map((entry) => (
                  <li key={`${entry.title}-${entry.seasonTitle ?? ""}`}>
                    <span className="font-bold text-ink">{entry.title}</span>
                    {entry.seasonTitle ? <span className="text-ink-secondary"> · {entry.seasonTitle}</span> : null}
                    {entry.outcome === "done_differently" ? <Badge variant="info">done differently</Badge> : null}
                  </li>
                ))}
              />
              <StatCard
                title="Couldn't"
                tone="neutral"
                count={stats.couldnt.length}
                items={stats.couldnt.map((entry) => (
                  <li key={`${entry.title}-${entry.seasonTitle ?? ""}`}>
                    <span className="font-bold text-ink">{entry.title}</span>
                    {entry.seasonTitle ? <span className="text-ink-secondary"> · {entry.seasonTitle}</span> : null}
                    {entry.note ? <span className="block text-xs text-ink-muted">{entry.note}</span> : null}
                  </li>
                ))}
                footnote="Kept honest. Nothing here is a mark against you."
              />
              <StatCard
                title="Partial progress"
                tone="info"
                count={stats.partial.length}
                items={stats.partial.map((entry) => (
                  <li key={`${entry.title}-${entry.seasonTitle ?? ""}`}>
                    <span className="font-bold text-ink">{entry.title}</span>
                    {entry.seasonTitle ? <span className="text-ink-secondary"> · {entry.seasonTitle}</span> : null}
                    {entry.achieved || entry.remaining ? (
                      <span className="block text-xs text-ink-muted">
                        {entry.achieved ? `Achieved: ${entry.achieved}` : ""}
                        {entry.achieved && entry.remaining ? " · " : ""}
                        {entry.remaining ? `Remains: ${entry.remaining}` : ""}
                      </span>
                    ) : null}
                  </li>
                ))}
                footnote="Partial progress is real progress."
              />
              <StatCard
                title="Still blocked or waited"
                tone="warning"
                count={stats.waitingStarted.length}
                items={stats.waitingStarted.map((entry) => (
                  <li key={`${entry.title}-${entry.reason}`}>
                    <span className="font-bold text-ink">{entry.title}</span>
                    <span className="text-ink-secondary"> — {entry.reason}</span>
                    {entry.resolved ? <Badge variant="positive">resolved</Badge> : null}
                  </li>
                ))}
              />
              <StatCard
                title="Plot Twists"
                tone="info"
                count={stats.plotTwists.length}
                items={stats.plotTwists.map((entry) => (
                  <li key={entry.summary.slice(0, 40)}>
                    {entry.seasonTitle ? <span className="font-bold text-ink">{entry.seasonTitle}: </span> : null}
                    {entry.summary}
                  </li>
                ))}
              />
              <StatCard
                title="Milestones & Seasons"
                tone="positive"
                count={stats.milestonesReached.length + stats.seasonsCompleted.length}
                items={[
                  ...stats.milestonesReached.map((entry) => (
                    <li key={`m-${entry.title}-${entry.seasonTitle ?? ""}`}>
                      Milestone reached: <span className="font-bold text-ink">{entry.title}</span>
                      {entry.seasonTitle ? <span className="text-ink-secondary"> · {entry.seasonTitle}</span> : null}
                    </li>
                  )),
                  ...stats.seasonsCompleted.map((entry) => (
                    <li key={`s-${entry.title}`}>Season completed: <span className="font-bold text-ink">{entry.title}</span></li>
                  )),
                ]}
              />
              <div className="rounded-card border border-border bg-surface p-5 md:col-span-2">
                <p className="text-sm text-ink-secondary">
                  <span className="font-bold text-ink">{stats.activeDays}</span>{" "}
                  {stats.activeDays === 1 ? "Scene" : "Scenes"} touched this week — returning to
                  your goals at all is the metric that matters here.
                </p>
              </div>
            </div>
          )}
        </section>

        <WeeklyReviewForm
          weekStart={weekStart}
          learned={review?.learned ?? null}
          focusNext={review?.focusNext ?? null}
        />
      </div>
    </Container>
  );
}

function StatCard({
  title,
  tone,
  count,
  items,
  footnote,
}: {
  title: string;
  tone: "positive" | "neutral" | "info" | "warning";
  count: number;
  items: React.ReactNode[];
  footnote?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
        <Badge variant={tone}>{count}</Badge>
      </div>
      {items.length > 0 ? (
        <ul role="list" className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-ink-secondary">
          {items}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">Nothing recorded.</p>
      )}
      {footnote ? <p className="mt-3 text-xs text-ink-muted">{footnote}</p> : null}
    </Card>
  );
}
