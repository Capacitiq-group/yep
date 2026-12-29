import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { getTemplate, isTemplateSlug } from "@/features/templates/library";
import { getTemplateCategory } from "@/features/templates/data/categories";
import { SeasonDraftForm } from "@/features/seasons/components/season-draft-form";
import { getTodayForSession } from "@/server/seasons/actions";
import { getSelectionForCreation } from "@/server/seasons/service";
import { requireUser } from "@/server/auth/session";
import { seasonCategoryMeta } from "@/features/seasons/types";

export const instant = false;

/**
 * Season creation from a Stage 06 template selection (§11). The saved
 * selection (the user's personalised snapshot) is expanded against the
 * catalogue into an editable draft. The shared template is never
 * modified — every write targets the user's own Season rows, and the
 * selection flips to 'converted' only after a successful creation.
 */
export default async function TemplateSeasonPage({
  params,
}: {
  params: Promise<{ selectionId: string }>;
}) {
  const user = await requireUser("/app/seasons/new");
  const { selectionId } = await params;
  const [result, today] = await Promise.all([
    getSelectionForCreation(user.id, selectionId),
    getTodayForSession(),
  ]);

  if (!result.ok) {
    return (
      <Container className="py-8 sm:py-10 lg:py-12">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <Alert variant="error" title="That selection isn't available">
            {result.error}
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Link href="/app/seasons/new" className="font-bold text-accent-strong hover:underline">
              Back to Start a Season
            </Link>
            <Link href="/app/templates" className="font-bold text-accent-strong hover:underline">
              Browse the Template Library
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  const selection = result.data;

  // The selection was already turned into a Season: continue to it
  // instead of dead-ending (Stage 08 — a repeated entry is never a
  // duplicate creation, it's a redirect to the Season that exists).
  if (selection.seasonIdIfConverted) {
    redirect(`/app/seasons/${selection.seasonIdIfConverted}?welcome=duplicate`);
  }

  const template = isTemplateSlug(selection.templateId) ? getTemplate(selection.templateId) : undefined;
  if (!template) notFound();

  const category = getTemplateCategory(template.categoryId);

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
          <span aria-current="page" className="font-bold text-ink">{template.name}</span>
        </nav>

        <header className="flex flex-col gap-2">
          <p className="eyebrow">{category.name}</p>
          <PageHeader
            title={`Start "${selection.planName}"`}
            description="This draft comes from your saved selection. Change anything below — the original template stays untouched, and nothing is fixed until you start it."
          />
        </header>

        {template.suggestedDuration ? (
          <Card tone="quiet" className="flex items-start gap-3 p-4">
            <AlertCircle size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-ink-secondary" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-ink-secondary">
              The template suggests about {template.suggestedDuration} — a gentle reference, never a
              deadline. Adjust or ignore it below.
            </p>
          </Card>
        ) : null}

        <SeasonDraftForm
          mode="template"
          today={today}
          selectionId={selection.selectionId}
          initialValues={{
            title: selection.planName,
            description: "",
            outcome: selection.desiredOutcome ?? template.outcome,
            category: seasonCategoryMeta(template.categoryId),
            customCategory: "",
            startDate: today,
            targetDate: selection.targetDate ?? "",
            milestones: selection.milestones,
            activities: selection.activities,
          }}
        />
      </div>
    </Container>
  );
}
