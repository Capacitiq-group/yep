import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/app/page-header";
import { Container } from "@/components/ui/container";
import { SeasonDraftForm } from "@/features/seasons/components/season-draft-form";
import { getTodayForSession } from "@/server/seasons/actions";
import { getOnboardingRow } from "@/server/onboarding/service";
import { requireUser } from "@/server/auth/session";
import { buildOwnSeasonUrl, resolveOwnSeasonIntent } from "@/lib/first-run";

export const instant = false;

export const metadata = {
  title: "Build your own Season",
  description: "What do you want to work towards? Start simple — Yep adapts as you go.",
};

/**
 * "Build my own" Season creation (Stage 07 §10 Option B, activated by
 * Stage 08). The user defines what they want, why it matters, what
 * success looks like and when they'll begin — milestones optional,
 * target date optional, no assumption of a 90-day length.
 *
 * Stage 08 additions:
 *  - `?intent=<uuid>` — a server-generated idempotency anchor for this
 *    creation attempt. Refreshing, going back or retrying keeps the
 *    same URL (and therefore the same submission key), so a repeated
 *    submission returns the original Season instead of duplicating it.
 *    A bare visit to this page is redirected to an intentful URL.
 *  - `?first=1` — the guided first-run entry from onboarding. The
 *    "first focus" sketch saved during onboarding (if any) prefills the
 *    draft; everything stays editable and the review step shows it
 *    before anything is saved.
 */
export default async function OwnSeasonPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/app/seasons/new/own");
  const params = await searchParams;
  const today = await getTodayForSession();

  // One stable intent per creation attempt (validated UUID or regenerate).
  const { intent, firstRun } = resolveOwnSeasonIntent(params);
  if (!intent) {
    redirect(buildOwnSeasonUrl(crypto.randomUUID(), firstRun));
  }
  const row = firstRun ? await getOnboardingRow(user.id) : null;
  const draftTitle = row?.first_focus_title ?? "";
  const draftOutcome = row?.first_focus_outcome ?? "";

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
          title={firstRun && draftTitle ? "Let's shape your first Season" : "Build your own Season"}
          description={
            firstRun && draftTitle
              ? "Everything you said about your first focus is already drafted below — change anything, or clear it and start fresh."
              : "Answer what you can, skip what you can't yet. A Season is flexible — approximately ninety days is a suggestion, never a rule."
          }
        />

        <SeasonDraftForm
          mode="own"
          today={today}
          submissionKey={intent}
          firstRun={firstRun}
          initialValues={{
            title: draftTitle,
            description: "",
            outcome: draftOutcome,
            category: "custom",
            customCategory: "",
            startDate: today,
            targetDate: "",
            milestones: [],
            activities: [],
          }}
        />
      </div>
    </Container>
  );
}
