import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, PartyPopper } from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { seasonStatusMeta } from "@/features/seasons/lifecycle";
import { getSeasonCategory } from "@/features/seasons/types";
import { SeasonWorkspace } from "@/features/seasons/components/season-workspace";
import { EditSeasonControl } from "@/features/seasons/components/edit-season-control";
import { SeasonLifecycleControls } from "@/features/seasons/components/season-lifecycle-controls";
import { DeleteSeasonControl } from "@/features/seasons/components/delete-season-control";
import { getTodayForSession } from "@/server/seasons/actions";
import { formatShortDate } from "@/lib/utils/dates";
import { getSeasonDetail } from "@/server/seasons/service";
import { requireUser } from "@/server/auth/session";

export const instant = false;

/**
 * Season detail (Stage 07): the full plan — lifecycle controls, edit,
 * milestones, activities, Waiting Room view, Plot Twist and change
 * history. Data is verified server-side (session identity + RLS); a
 * Season that doesn't belong to the caller renders 404, never an error.
 */
export default async function SeasonDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/app/seasons");
  const { id } = await params;
  const [detail, today, query] = await Promise.all([
    getSeasonDetail(user.id, id),
    getTodayForSession(),
    searchParams,
  ]);

  if (!detail) notFound();

  const { season, milestones, activities, waitingOn, latestOutcomes, changes } = detail;
  const category = getSeasonCategory(season.category);
  const statusMeta = seasonStatusMeta[season.status];

  const welcome = typeof query.welcome === "string" ? query.welcome : undefined;

  const waitingByActivity: Record<
    string,
    { reason: string; involved: string | null; expectedFollowUp: string | null }
  > = {};
  for (const entry of waitingOn) {
    waitingByActivity[entry.activityId] = {
      reason: entry.reason,
      involved: entry.involved,
      expectedFollowUp: entry.expectedFollowUp,
    };
  }
  const latestOutcomeRecord: Record<
    string,
    { outcome: string; note: string | null; achieved: string | null; remaining: string | null }
  > = {};
  for (const [activityId, outcome] of latestOutcomes.entries()) {
    latestOutcomeRecord[activityId] = outcome;
  }

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/app/seasons" className="font-bold text-ink-secondary hover:text-ink hover:underline">
            My Seasons
          </Link>
          <span aria-hidden="true" className="text-ink-muted">/</span>
          <span aria-current="page" className="font-bold text-ink">{season.title}</span>
        </nav>

        {welcome === "template" ? (
          <Card tone="featured" className="flex items-start gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast">
              <PartyPopper size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0 text-sm leading-relaxed text-ink-secondary">
              <p className="font-bold text-ink">Your Season is live.</p>
              <p className="mt-1">
                Everything came from your personalised template — and every part of it is yours to
                change. Add due dates, split big steps smaller, or start with just one activity.
              </p>
            </div>
          </Card>
        ) : null}
        {welcome === "new" ? (
          <Card tone="featured" className="flex items-start gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast">
              <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0 text-sm leading-relaxed text-ink-secondary">
              <p className="font-bold text-ink">Season created.</p>
              <p className="mt-1">Simple is fine. Add your first small activity whenever you&apos;re ready.</p>
            </div>
          </Card>
        ) : null}
        {welcome === "duplicate" ? (
          <Card tone="quiet" className="p-4">
            <p className="text-sm text-ink-secondary">
              This submission had already gone through — you&apos;re looking at the Season it created,
              and no duplicate was made.
            </p>
          </Card>
        ) : null}

        <PageHeader title={season.title} description={season.description ?? undefined} />

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info" className="gap-1.5">
            <category.icon size={13} strokeWidth={2} aria-hidden="true" />
            {season.category === "custom" && season.customCategory ? season.customCategory : category.name}
          </Badge>
          <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge>
          <span className="text-sm text-ink-secondary">
            Started {formatShortDate(season.startDate, today)}
            {season.targetDate ? ` · aiming for ${formatShortDate(season.targetDate, today)}` : " · no fixed date"}
          </span>
        </div>

        {season.outcome ? (
          <Card tone="quiet" className="p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">What success looks like</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{season.outcome}</p>
          </Card>
        ) : null}

        <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
          <SeasonLifecycleControls seasonId={season.id} status={season.status} />
          <EditSeasonControl season={season} />
          <DeleteSeasonControl
            seasonId={season.id}
            seasonTitle={season.title}
            counts={{ milestones: milestones.length, activities: activities.length }}
          />
        </div>

        <SeasonWorkspace
          season={season}
          milestones={milestones}
          activities={activities}
          waitingByActivity={waitingByActivity}
          latestOutcomes={latestOutcomeRecord}
          changes={changes}
          today={today}
          archived={season.status === "archived"}
        />
      </div>
    </Container>
  );
}
