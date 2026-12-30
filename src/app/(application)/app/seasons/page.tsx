import Link from "next/link";
import { ArrowRight, LayoutTemplate, Map, PauseCircle, Sparkles } from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { appNavItems } from "@/config/navigation";
import { getSeasonCategory } from "@/features/seasons/types";
import type { SeasonStatus } from "@/features/seasons/types";
import { seasonStatusMeta, ACTIVE_SEASON_STATUSES, SETTLED_SEASON_STATUSES } from "@/features/seasons/lifecycle";
import { formatShortDate } from "@/lib/utils/dates";
import { listPendingSelections, listSeasons } from "@/server/seasons/service";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export const metadata = {
  title: appNavItems[1].title,
  description:
    "Your seasons — flexible journeys with milestones, activities and honest progress.",
};

/**
 * My Seasons (Stage 07) — the home of the planning engine. Seasons are
 * grouped by lifecycle state so a paused Season never reads as an
 * active priority; completed, archived and set-down Seasons keep their
 * full records. Saved Stage 06 template selections that haven't become
 * Seasons yet surface here with their honest one-click start.
 */
export default async function SeasonsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const user = await requireUser("/app/seasons");
  const all = await listSeasons(user.id);
  const chosen = status && Object.hasOwn(seasonStatusMeta, status) ? (status as SeasonStatus) : null;
  const summaries = chosen ? all.filter((entry) => entry.season.status === chosen) : all;
  const pendingSelections = await listPendingSelections(user.id);

  const current = summaries.filter((entry) => ACTIVE_SEASON_STATUSES.includes(entry.season.status));
  const resting = summaries.filter((entry) =>
    (["paused", "waiting", "draft"] as SeasonStatus[]).includes(entry.season.status)
  );
  const settled = summaries.filter((entry) => SETTLED_SEASON_STATUSES.includes(entry.season.status));

  const hasAny = summaries.length > 0 || pendingSelections.length > 0;

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <PageHeader
          title={appNavItems[1].title}
          description={appNavItems[1].subtitle}
          action={
            <Link href="/app/seasons/new" className={buttonStyles("primary", "md")}>
              <Sparkles size={18} strokeWidth={2} aria-hidden="true" />
              Start a Season
            </Link>
          }
        />

        {all.length > 0 ? (
          <nav aria-label="Filter Seasons by state" className="flex flex-wrap gap-2">
            <Link href="/app/seasons" aria-current={!chosen ? "page" : undefined} className={buttonStyles(!chosen ? "primary" : "secondary", "sm")}>All</Link>
            {(Object.keys(seasonStatusMeta) as SeasonStatus[]).map((key) => (
              <Link key={key} href={`/app/seasons?status=${key}`} aria-current={chosen === key ? "page" : undefined} className={buttonStyles(chosen === key ? "primary" : "secondary", "sm")}>
                {seasonStatusMeta[key].label}
              </Link>
            ))}
          </nav>
        ) : null}
        {chosen && summaries.length === 0 ? <p className="text-ink-secondary">No Seasons in this state.</p> : null}

        {!hasAny && !chosen ? (
          <Card tone="featured">
            <EmptyState
              icon={Map}
              title="You haven&rsquo;t started a Season yet"
              body="A Season is a flexible arc around one ambition — planned, lived and reviewed at your pace. Start from a template, or build your own in a couple of minutes. It is never a compulsory 90-day challenge."
              action={
                <Link href="/app/seasons/new" className={buttonStyles("primary", "md")}>
                  Start your first Season
                </Link>
              }
              secondaryAction={
                <Link href="/app/templates" className="text-sm font-bold text-accent-strong hover:underline">
                  Browse the Template Library &rarr;
                </Link>
              }
            />
          </Card>
        ) : null}

        {pendingSelections.length > 0 ? (
          <section aria-labelledby="saved-selections-heading" className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <LayoutTemplate size={18} strokeWidth={2} className="text-ink-secondary" aria-hidden="true" />
              <h2 id="saved-selections-heading" className="font-display text-h3 font-bold text-ink">
                Saved template selections
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Personalised copies from the Template Library that haven&rsquo;t become Seasons yet.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {pendingSelections.map((selection) => (
                <Card key={selection.id} className="p-5">
                  <Badge variant="info">{selection.templateName}</Badge>
                  <h3 className="mt-3 font-display text-lg font-bold text-ink">{selection.planName}</h3>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Saved {formatShortDate(selection.createdAt.slice(0, 10))} — everything in it is yours to
                    change before it starts.
                  </p>
                  <Link
                    href={`/app/seasons/new/template/${selection.id}`}
                    className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-accent-strong hover:underline"
                  >
                    Start this Season
                    <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        {current.length > 0 ? (
          <SeasonGroup
            id="current"
            heading="In motion"
            description="The Seasons currently getting your attention."
            items={current}
          />
        ) : null}

        {resting.length > 0 ? (
          <SeasonGroup
            id="resting"
            heading="Resting or taking shape"
            description="Drafts, paused and waiting Seasons — no pressure, all records kept."
            items={resting}
          />
        ) : null}

        {settled.length > 0 ? (
          <SeasonGroup
            id="settled"
            heading="Completed &amp; set down"
            description="Everything here keeps its milestones, activities and story."
            items={settled}
          />
        ) : null}

        {hasAny && summaries.length > 0 ? (
          <Card tone="quiet" className="p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink-secondary">
                <PauseCircle size={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0 text-sm leading-relaxed text-ink-secondary">
                <p className="font-bold text-ink">When life changes, your plan changes with it.</p>
                <p className="mt-1">
                  Pause a Season when you need to, adjust it when circumstances shift, and revisit it
                  whenever you&apos;re ready — nothing here is ever erased for changing direction.
                </p>
              </div>
            </div>
          </Card>
        ) : null}
      </div>
    </Container>
  );
}

interface SeasonGroupProps {
  id: string;
  heading: string;
  description: string;
  items: Array<{
    season: {
      id: string;
      title: string;
      description: string | null;
      outcome: string | null;
      status: SeasonStatus;
      category: ReturnType<typeof getSeasonCategory>["id"];
      customCategory: string | null;
      startDate: string;
      targetDate: string | null;
    };
    milestoneCount: number;
    milestonesDone: number;
    activityCount: number;
    activitiesDone: number;
    activitiesOpen: number;
  }>;
}

function SeasonGroup({ id, heading, description, items }: SeasonGroupProps) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <div>
        <h2 id={`${id}-heading`} className="font-display text-h3 font-bold text-ink">
          {heading}
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">{description}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map(({ season, milestoneCount, milestonesDone, activityCount, activitiesDone, activitiesOpen }) => {
          const category = getSeasonCategory(season.category);
          const statusMeta = seasonStatusMeta[season.status];
          return (
            <Card key={season.id} interactive className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info" className="gap-1.5">
                  <category.icon size={13} strokeWidth={2} aria-hidden="true" />
                  {season.category === "custom" && season.customCategory
                    ? season.customCategory
                    : category.name}
                </Badge>
                <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-ink">
                <Link href={`/app/seasons/${season.id}`} className="hover:underline">
                  {season.title}
                </Link>
              </h3>
              <p className="mt-1 text-sm text-ink-secondary">
                Started {formatShortDate(season.startDate)}
                {season.targetDate ? ` · aiming for ${formatShortDate(season.targetDate)}` : " · no fixed date"}
              </p>

              {season.outcome || season.description ? (
                <p className="mt-2 line-clamp-2 text-sm text-ink">{season.outcome || season.description}</p>
              ) : null}

              <div className="mt-4 flex flex-col gap-2">
                {milestoneCount > 0 ? (
                  <>
                    <div className="flex items-center justify-between text-xs font-bold text-ink-secondary">
                      <span>Milestones</span>
                      <span>
                        {milestonesDone}/{milestoneCount}
                      </span>
                    </div>
                    <ProgressBar
                      value={milestonesDone}
                      max={milestoneCount}
                      label={`${milestonesDone} of ${milestoneCount} milestones reached`}
                      size="sm"
                    />
                  </>
                ) : null}
                <p className="text-xs text-ink-secondary">
                  {activityCount === 0
                    ? "No activities yet — add the first small step."
                    : `${activitiesDone} done · ${activitiesOpen} open`}
                </p>
              </div>

              <Link
                href={`/app/seasons/${season.id}`}
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-accent-strong hover:underline"
              >
                Open Season
                <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
