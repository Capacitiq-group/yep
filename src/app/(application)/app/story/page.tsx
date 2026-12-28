import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { BookOpen, Map } from "lucide-react";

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
  title: appNavItems[2].title,
  description:
    "Your historical record of progress — the Timeline of Proof, kept honestly.",
};

/**
 * My Story — the user's historical record. The Timeline of Proof,
 * reflections, season episodes and finales arrive with the progress
 * stages; this page is the honest first-use experience: it explains
 * what will grow here and never fabricates history.
 */
export default function StoryPage() {
  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <PageHeader
          title={appNavItems[2].title}
          description={appNavItems[2].subtitle}
        />

        <Card tone="featured">
          <EmptyState
            icon={BookOpen}
            title="Your story grows as you do"
            body="Completed scenes, milestones, decisions and changes of direction will be recorded here exactly as they happen — the Timeline of Proof. Yep never invents achievements, so an empty story simply means the first step hasn&rsquo;t been taken yet."
            action={
              <Link href="/app/seasons" className={buttonStyles("primary", "md")}>
                <Map size={18} strokeWidth={2} aria-hidden="true" />
                Go to My Seasons
              </Link>
            }
          />
        </Card>
      </div>
    </Container>
  );
}
