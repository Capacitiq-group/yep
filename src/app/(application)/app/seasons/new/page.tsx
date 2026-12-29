import Link from "next/link";
import { ArrowRight, Hammer, LayoutTemplate } from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { getTodayForSession } from "@/server/seasons/actions";
import { formatShortDate } from "@/lib/utils/dates";
import { listPendingSelections } from "@/server/seasons/service";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export const metadata = {
  title: "Start a Season",
  description: "Start from a template or build your own — a simple plan is a real plan.",
};

/**
 * Season creation chooser (Stage 07 §10): the two honest starting
 * points. Templates populate a draft the user can personalise; Build
 * my own starts from a blank page. Neither path forces a target date
 * or a 90-day shape.
 */
export default async function NewSeasonPage() {
  const user = await requireUser("/app/seasons/new");
  const [pendingSelections, today] = await Promise.all([
    listPendingSelections(user.id),
    getTodayForSession(),
  ]);

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <PageHeader
          title="Start a Season"
          description="Two ways in — both completely yours to shape. Nothing is locked in, and no date is ever policed."
        />

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="flex flex-col p-6 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
              <LayoutTemplate size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-h3 font-bold text-ink">Start with a template</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Pick a proven starting point from the Template Library, adjust anything you like, and
              begin. The template stays untouched for everyone else.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              {pendingSelections.slice(0, 3).map((selection) => (
                <Link
                  key={selection.id}
                  href={`/app/seasons/new/template/${selection.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm font-bold text-ink transition-colors duration-(--duration-standard) ease-out-soft hover:border-border-strong hover:bg-accent-soft"
                >
                  <span className="min-w-0 truncate">
                    {selection.planName}
                    <span className="ml-2 font-sans text-xs font-semibold text-ink-muted">
                      saved {formatShortDate(selection.createdAt.slice(0, 10), today)}
                    </span>
                  </span>
                  <ArrowRight size={16} strokeWidth={2} className="shrink-0 text-ink-secondary" aria-hidden="true" />
                </Link>
              ))}
              <Link href="/app/templates" className={buttonStyles("primary", "md")}>
                Browse the Template Library
              </Link>
            </div>
          </Card>

          <Card className="flex flex-col p-6 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
              <Hammer size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-h3 font-bold text-ink">Build my own</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Start from a blank page: what you want, why it matters, and the first milestones — if
              you want them. Keep it simple now and add detail whenever it helps.
            </p>
            <div className="mt-auto pt-5">
              <Link href="/app/seasons/new/own" className={buttonStyles("primary", "md")}>
                Build my own Season
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Container>
  );
}
