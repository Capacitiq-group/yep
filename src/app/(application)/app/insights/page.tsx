import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { CirclePlay, Lightbulb } from "lucide-react";

import { computeInsights } from "@/features/insights/compute";
import { requireUser } from "@/server/auth/session";
import { readInsightData } from "@/server/insights/read";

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
  title: appNavItems[3].title,
  description:
    "Personal progress intelligence — patterns that emerge from your real activity.",
};

export default async function InsightsPage() {
  const user = await requireUser("/app/insights");
  const data = await readInsightData(user.id);
  const { sections, bySeason } = computeInsights(data, new Date().toISOString().slice(0, 10));
  const reviews = [...data.reviews].sort((a, b) => b.week_start.localeCompare(a.week_start)).slice(0, 4);
  const hasData = sections.some((s) => s.lines.length) || reviews.length > 0;

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <PageHeader title={appNavItems[3].title} description={appNavItems[3].subtitle} />
        {!hasData ? (
        <Card tone="featured">
          <EmptyState
            icon={Lightbulb}
            title="Insights develop from real progress"
            body="Consistency patterns, obstacles, comebacks and personal discoveries will appear here as Yep learns how you actually work — built only from the progress you record, never from made-up numbers. Nothing to analyse yet, and that is the honest starting point."
            action={
              <Link href="/app/now" className={buttonStyles("primary", "md")}>
                <CirclePlay size={18} strokeWidth={2} aria-hidden="true" />
                Back to Now Playing
              </Link>
            }
          />
        </Card>
        ) : (
          <>
            {sections.map((section) => (
              <section key={section.title} className="border-l-2 border-border pl-4">
                <h2 className="font-display text-h3 font-bold text-ink">{section.title}</h2>
                {(section.lines.length ? section.lines : ["Not enough recorded yet."]).map((line) => (
                  <p key={line} className="mt-2 text-ink-secondary">{line}</p>
                ))}
              </section>
            ))}
            {bySeason.length > 1 ? (
              <section>
                <h2 className="font-display text-h3 font-bold text-ink">Across your Seasons</h2>
                <ul className="mt-2 divide-y divide-border">
                  {bySeason.map((s) => (
                    <li key={s.id} className="py-3 text-sm text-ink-secondary">
                      <Link href={`/app/seasons/${s.id}`} className="block font-bold text-ink hover:underline">{s.title}</Link>
                      Activities finished: {s.finished}. Milestones reached: {s.milestones}. Outcomes recorded: {s.records}.
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {reviews.length ? (
              <section>
                <h2 className="font-display text-h3 font-bold text-ink">In your own words</h2>
                {reviews.map((r) => (
                  <div key={r.week_start} className="mt-3 text-sm text-ink-secondary">
                    <p className="font-bold text-ink">Week of {r.week_start}</p>
                    {r.learned ? <p>Learned: {r.learned}</p> : null}
                    {r.focus_next ? <p>Focus next: {r.focus_next}</p> : null}
                  </div>
                ))}
              </section>
            ) : null}
          </>
        )}
      </div>
    </Container>
  );
}
