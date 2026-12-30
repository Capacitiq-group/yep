import Link from "next/link";
import {
  BookOpen,
  CircleCheck,
  CircleSlash,
  Flag,
  Map as MapIcon,
  NotebookPen,
  PauseCircle,
  PlayCircle,
  Puzzle,
  RotateCcw,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { appNavItems } from "@/config/navigation";
import { timelineEventMeta } from "@/features/seasons/lifecycle";
import { requireUser } from "@/server/auth/session";
import { formatSceneHeading, formatShortDate } from "@/lib/utils/dates";
import { parseStoryFilters } from "@/features/insights/story-filters";
import { listSeasons } from "@/server/seasons/service";
import { listTimeline } from "@/server/seasons/story";

export const instant = false;

export const metadata = {
  title: appNavItems[2].title,
  description:
    "Your historical record of progress — the Timeline of Proof, kept honestly.",
};

const EVENT_ICONS: Record<string, LucideIcon> = {
  season_created: MapIcon,
  milestone_completed: Flag,
  activity_completed: CircleCheck,
  partial_progress: NotebookPen,
  season_paused: PauseCircle,
  season_resumed: PlayCircle,
  season_completed: Trophy,
  season_reopened: RotateCcw,
  season_abandoned: CircleSlash,
  plan_adjusted: Puzzle,
  weekly_review_saved: BookOpen,
};

/**
 * My Story (Stage 07 §23) — the Timeline of Proof. Every meaningful
 * event the engine recorded, exactly as it happened: seasons started,
 * milestones reached, activities completed, partial progress, pauses,
 * resumptions, completions, plan adjustments, saved reviews. Nothing
 * is invented, nothing is deleted, nothing is visible to anyone else.
 */
export default async function StoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/app/story");
  const query = await searchParams;
  const page = typeof query.page === "string" && /^\d+$/.test(query.page) ? Math.max(1, Number(query.page)) : 1;

  const filters = parseStoryFilters(query);
  const filtered = Object.values(filters).some(Boolean);
  const timeline = await listTimeline(user.id, page, 30, filters);
  const seasons = await listSeasons(user.id);
  const pageHref = (p: number) =>
    `/app/story?${new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), page: String(p) })}`;
  const field = "rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink";
  const today = new Date().toISOString().slice(0, 10);

  // Group events by day for a calm, readable timeline.
  const days = new Map<string, typeof timeline.events>();
  for (const event of timeline.events) {
    const day = event.occurredAt.slice(0, 10);
    const list = days.get(day) ?? [];
    list.push(event);
    days.set(day, list);
  }

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <PageHeader
          title={appNavItems[2].title}
          description={appNavItems[2].subtitle}
          action={
            <Link href="/app/episode" className={buttonStyles("secondary", "md")}>
              Review the week
            </Link>
          }
        />

        <form method="get" className="flex flex-wrap items-end gap-2">
          <input name="q" defaultValue={filters.q} placeholder="Search your story" aria-label="Search" className={field} />
          <select name="season" defaultValue={filters.season} aria-label="Season" className={field}>
            <option value="">All Seasons</option>
            {seasons.map(({ season }) => (<option key={season.id} value={season.id}>{season.title}</option>))}
          </select>
          <select name="type" defaultValue={filters.type} aria-label="Event type" className={field}>
            <option value="">All events</option>
            {Object.entries(timelineEventMeta).map(([value, m]) => (<option key={value} value={value}>{m.label}</option>))}
          </select>
          <input type="date" name="from" defaultValue={filters.from} aria-label="From date" className={field} />
          <input type="date" name="to" defaultValue={filters.to} aria-label="To date" className={field} />
          <button type="submit" className={buttonStyles("secondary", "sm")}>Filter</button>
          {filtered ? <Link href="/app/story" className="text-sm font-bold text-accent-strong">Clear</Link> : null}
        </form>

        {timeline.events.length === 0 && filtered ? (
          <p className="text-ink-secondary">No recorded moments match these filters.</p>
        ) : timeline.events.length === 0 ? (
          <Card tone="featured">
            <EmptyState
              icon={BookOpen}
              title="Your story grows as you do"
              body="Completed scenes, milestones reached, decisions and changes of direction are recorded here exactly as they happen — the Timeline of Proof. Yep never invents achievements, so an empty story simply means the first step hasn't been taken yet."
              action={
                <Link href="/app/seasons/new" className={buttonStyles("primary", "md")}>
                  Start a Season
                </Link>
              }
            />
          </Card>
        ) : (
          <>
            <p className="text-sm text-ink-secondary">
              {timeline.total} {timeline.total === 1 ? "moment" : "moments"} of proof, kept
              privately and permanently.
            </p>

            <ol role="list" className="flex flex-col gap-8">
              {[...days.entries()].map(([day, events]) => (
                <li key={day} className="flex flex-col gap-3">
                  <h2 className="font-display text-lg font-bold text-ink">
                    {day === today ? "Today" : formatSceneHeading(day)}
                  </h2>
                  <div className="flex flex-col gap-2 border-l-2 border-border pl-4">
                    {events.map((event) => {
                      const meta = timelineEventMeta[event.eventType] ?? { label: event.eventType, tone: "neutral" as const };
                      const Icon = EVENT_ICONS[event.eventType] ?? BookOpen;
                      const metadata = event.metadata ?? {};
                      const seasonTitle = typeof metadata.season_title === "string" ? metadata.season_title : null;
                      const activityTitle = typeof metadata.activity_title === "string" ? metadata.activity_title : null;
                      const milestoneTitle = typeof metadata.milestone_title === "string" ? metadata.milestone_title : null;
                      const note = typeof metadata.note === "string" ? metadata.note : null;
                      const plotTwist = typeof metadata.plot_twist === "string" ? metadata.plot_twist : null;
                      const weekStart = typeof metadata.week_start === "string" ? metadata.week_start : null;

                      return (
                        <div key={event.id} className="rounded-lg border border-border bg-surface p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                              <Icon size={15} strokeWidth={2} aria-hidden="true" />
                            </span>
                            <span className="text-sm font-bold text-ink">{meta.label}</span>
                            <span className="text-xs text-ink-muted">
                              {formatShortDate(event.occurredAt.slice(0, 10), today)}
                            </span>
                          </div>
                          <p className="mt-1.5 pl-10 text-sm leading-relaxed text-ink-secondary">
                            {seasonTitle ? <span className="font-bold text-ink">{seasonTitle}</span> : null}
                            {event.seasonId ? (<Link href={`/app/seasons/${event.seasonId}`} className="ml-2 underline">Open Season</Link>) : null}
                            {activityTitle ? (
                              <>
                                {seasonTitle ? " — " : ""}
                                <span className="font-bold text-ink">{activityTitle}</span>
                              </>
                            ) : null}
                            {milestoneTitle ? (
                              <>
                                {seasonTitle ? " — " : ""}
                                <span className="font-bold text-ink">{milestoneTitle}</span>
                              </>
                            ) : null}
                            {!seasonTitle && !activityTitle && !milestoneTitle && weekStart ? (
                              <span>the week of {formatShortDate(weekStart, today)}</span>
                            ) : null}
                            {plotTwist ? <span className="block mt-1">{plotTwist}</span> : null}
                            {note ? <span className="block mt-1 text-ink-muted">&ldquo;{note}&rdquo;</span> : null}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex items-center justify-between">
              {page > 1 ? (
                <Link href={pageHref(page - 1)} className={buttonStyles("secondary", "sm")}>
                  Newer
                </Link>
              ) : (
                <span />
              )}
              {timeline.hasNextPage ? (
                <Link href={pageHref(page + 1)} className={buttonStyles("secondary", "sm")}>
                  Older
                </Link>
              ) : (
                <span />
              )}
            </div>
          </>
        )}
      </div>
    </Container>
  );
}
