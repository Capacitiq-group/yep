import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { CirclePlay, Lightbulb } from "lucide-react";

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

/**
 * My Insights — personal progress intelligence. Insights are derived
 * exclusively from a user's own recorded activity; with no recorded
 * progress there is nothing honest to show, so this release presents
 * the destination and explains how insights will develop. No
 * fabricated statistics, ever.
 */
export default function InsightsPage() {
  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <PageHeader
          title={appNavItems[3].title}
          description={appNavItems[3].subtitle}
        />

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
      </div>
    </Container>
  );
}
