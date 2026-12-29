import Link from "next/link";

import { PageHeader } from "@/components/layout/app/page-header";
import { Container } from "@/components/ui/container";
import { SeasonDraftForm } from "@/features/seasons/components/season-draft-form";
import { getTodayForSession } from "@/server/seasons/actions";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export const metadata = {
  title: "Build your own Season",
  description: "What do you want to work towards? Start simple — Yep adapts as you go.",
};

/**
 * "Build my own" Season creation (Stage 07 §10 Option B). The user
 * defines what they want, why it matters, what success looks like and
 * when they'll begin — milestones optional, target date optional, no
 * assumption of a 90-day length.
 */
export default async function OwnSeasonPage() {
  await requireUser("/app/seasons/new/own");
  const today = await getTodayForSession();

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/app/seasons" className="font-bold text-ink-secondary hover:text-ink hover:underline">
            My Seasons
          </Link>
          <span aria-hidden="true" className="text-ink-muted">/</span>
          <Link href="/app/seasons/new" className="font-bold text-ink-secondary hover:text-ink hover:underline">
            Start a Season
          </Link>
          <span aria-hidden="true" className="text-ink-muted">/</span>
          <span aria-current="page" className="font-bold text-ink">Build my own</span>
        </nav>

        <PageHeader
          title="Build your own Season"
          description="Answer what you can, skip what you can't yet. A Season is flexible — approximately ninety days is a suggestion, never a rule."
        />

        <SeasonDraftForm mode="own" today={today} />
      </div>
    </Container>
  );
}
