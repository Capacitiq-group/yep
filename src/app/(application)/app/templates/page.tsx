import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { CirclePlay, LayoutTemplate } from "lucide-react";

import { templatesNavItem } from "@/config/navigation";

/**
 * The guarded layout reads the session (and supabase-js consults token
 * expiry via Date.now()), so navigations into this segment may block
 * while the session check streams. Opting this page out of instant-
 * navigation validation per the official Cache Components migration
 * guide — adopting `use cache: private` session reads is future work.
 */
export const instant = false;

export const metadata = {
  title: templatesNavItem.title,
  description:
    "The Template Library — starting points for your next season. Arriving in Stage 06.",
};

/**
 * Explore Templates — structural destination for the Stage 06 Template
 * Library. The route and its entry points (sidebar, account menu,
 * empty states, My Seasons) are live now; browsing, saving and
 * activating templates arrive with the library itself. Nothing here
 * pretends to list templates that do not exist yet.
 */
export default function TemplatesPage() {
  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <PageHeader
          title={templatesNavItem.title}
          description={templatesNavItem.subtitle}
        />

        <Card tone="featured">
          <EmptyState
            icon={LayoutTemplate}
            title="The Template Library is on its way"
            body="Starting points for seasons — travel, craft, learning, wellbeing and more — are being built right now. When the library opens you will be able to browse it freely, then save, customise and activate a template as your own season."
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
