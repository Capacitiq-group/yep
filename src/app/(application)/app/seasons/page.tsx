import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { LayoutTemplate, Map } from "lucide-react";

import { appNavItems, templatesNavItem } from "@/config/navigation";

/**
 * The guarded layout reads the session (and supabase-js consults token
 * expiry via Date.now()), so navigations into this segment may block
 * while the session check streams. Opting this page out of instant-
 * navigation validation per the official Cache Components migration
 * guide — adopting `use cache: private` session reads is future work.
 */
export const instant = false;

export const metadata = {
  title: appNavItems[1].title,
  description:
    "Your seasons — journeys of about ninety days told one scene at a time.",
};

/**
 * My Seasons — the home of the user's journeys. The season engine
 * (creation, milestones, activities, states) arrives in its own stage;
 * this release establishes the destination with an honest empty state
 * and the path towards it: the Template Library.
 *
 * No user data is rendered on this page yet; the guarded layout (and
 * the proxy) already require authentication for the whole /app area.
 */
export default function SeasonsPage() {
  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <PageHeader
          title={appNavItems[1].title}
          description={appNavItems[1].subtitle}
          action={
            <Link href="/app/templates" className={buttonStyles("primary", "md")}>
              <LayoutTemplate size={18} strokeWidth={2} aria-hidden="true" />
              Explore Templates
            </Link>
          }
        />

        <Card tone="featured">
          <EmptyState
            icon={Map}
            title="You haven&rsquo;t started a season yet"
            body="A season is an arc of about ninety days around one ambition — planned, lived and reviewed at your pace. It is never a compulsory deadline. When season creation arrives, it will start here; until then, browsing the Template Library is the best way to prepare."
            action={
              <Link href="/app/templates" className={buttonStyles("primary", "md")}>
                <LayoutTemplate size={18} strokeWidth={2} aria-hidden="true" />
                {templatesNavItem.label}
              </Link>
            }
            secondaryAction={
              <Link
                href="/"
                className="text-sm font-bold text-accent-strong hover:underline"
              >
                How seasons work &rarr;
              </Link>
            }
          />
        </Card>
      </div>
    </Container>
  );
}
