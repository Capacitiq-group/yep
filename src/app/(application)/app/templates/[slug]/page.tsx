import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { CircleAlert, Check, ListChecks, PencilRuler, UserRound, PackageOpen } from "lucide-react";

import { PageHeader } from "@/components/layout/app/page-header";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { buttonStyles } from "@/components/ui/button";

import {
  getTemplate,
  templateStructure,
} from "@/features/templates/library";
import { getTemplateCategory } from "@/features/templates/data/categories";
import { FavouriteButton } from "@/features/templates/components/favourite-button";
import { listFavouriteSlugs } from "@/server/templates/service";
import { requireUser } from "@/server/auth/session";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) {
    return { title: "Template not found" };
  }
  return {
    title: template.name,
    description: template.purpose,
  };
}

/**
 * Template preview (Stage 06) — everything a user needs to understand
 * a template BEFORE choosing it: purpose, description, suggested
 * outcome, milestones, activities, an honest duration suggestion (a
 * suggestion, never a deadline) and exactly what they'll be able to
 * personalise. The shared template is presented read-only — using it
 * creates a personal copy via /use, never a modification.
 */
export default async function TemplatePreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await io();
  const user = await requireUser("/app/templates");
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) {
    notFound();
  }

  const favourites = await listFavouriteSlugs(user.id);
  const category = getTemplateCategory(template.categoryId);
  const CategoryIcon = category.icon;
  const { milestoneCount, activityCount } = templateStructure(template);

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <Link
          href="/app/templates"
          className="text-sm font-bold text-ink-secondary hover:text-ink hover:underline"
        >
          &larr; Back to the Template Library
        </Link>

        {/* Header */}
        <header className="flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-pill border border-sky-border bg-sky-soft px-4 py-1.5 text-sm font-bold text-ink">
              <CategoryIcon size={16} strokeWidth={2.25} aria-hidden="true" />
              {category.name}
            </span>
            <span className="relative z-10">
              <FavouriteButton
                templateId={template.slug}
                templateName={template.name}
                initialFavourite={favourites.has(template.slug)}
                size="md"
              />
            </span>
          </div>

          <PageHeader
            title={template.name}
            description={template.purpose}
          />

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/app/templates/${template.slug}/use`}
              className={buttonStyles("primary", "lg")}
            >
              Use this template
            </Link>
            <p className="self-center text-sm leading-relaxed text-ink-secondary">
              You&rsquo;ll personalise your own copy before anything is saved.
            </p>
          </div>
        </header>

        {/* What this is */}
        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              What this template is for
            </h2>
            <p className="mt-3 leading-relaxed text-ink-secondary">
              {template.description}
            </p>
            <div className="mt-6 rounded-card border border-accent-border bg-accent-soft p-5">
              <p className="data-label">You&rsquo;ll be working towards</p>
              <p className="mt-2 font-display text-lg font-bold leading-relaxed text-ink">
                {template.outcome}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary">
              <span className="font-bold text-ink">
                {milestoneCount} {milestoneCount === 1 ? "milestone" : "milestones"}
                {" \u00b7 "}
                {activityCount} {activityCount === 1 ? "activity" : "activities"}
              </span>
              <span>
                Suggested pace:{" "}
                <span className="font-semibold text-ink">
                  {template.suggestedDuration ?? "Open-ended — you set the rhythm"}
                </span>
              </span>
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
              <CircleAlert size={14} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0" />
              The suggested pace is a gentle reference, not a deadline. Yep
              never penalises a slower month — plans adapt to life here.
            </p>
          </div>
        </Card>

        {/* Who it suits + what to have ready */}
        <div className="grid gap-6 sm:grid-cols-2">
          <Card>
            <div className="p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                  <UserRound size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <h2 className="font-display text-h3 font-bold text-ink">
                  Who this fits
                </h2>
              </div>
              <ul role="list" className="mt-5 flex flex-col gap-3">
                {template.suitedFor.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-3 text-sm leading-relaxed text-ink-secondary"
                  >
                    <Check
                      size={16}
                      strokeWidth={2.5}
                      aria-hidden="true"
                      className="mt-1 shrink-0 text-accent-strong"
                    />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card>
            <div className="p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                  <PackageOpen size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <h2 className="font-display text-h3 font-bold text-ink">
                  What to have ready
                </h2>
              </div>
              <ul role="list" className="mt-5 flex flex-col gap-3">
                {template.prepare.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-3 text-sm leading-relaxed text-ink-secondary"
                  >
                    <Check
                      size={16}
                      strokeWidth={2.5}
                      aria-hidden="true"
                      className="mt-1 shrink-0 text-accent-strong"
                    />
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-ink-muted">
                Nothing here costs money or needs paperwork — just things you
                can put together in a quiet half hour.
              </p>
            </div>
          </Card>
        </div>

        {/* Milestones */}
        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Suggested milestones
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              The stages this journey typically moves through.
            </p>
            <ol role="list" className="mt-5 flex flex-col gap-4">
              {template.milestones.map((milestone, index) => (
                <li key={milestone.id} className="flex items-start gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent-border bg-accent-soft font-display text-sm font-extrabold text-accent-strong"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-ink">{milestone.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                      {milestone.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Card>

        {/* Activities */}
        <Card>
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-h3 font-bold text-ink">
              Suggested activities
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Real, concrete things to do — grouped by the milestone they feed.
            </p>
            <div className="mt-5 flex flex-col gap-6">
              {template.milestones.map((milestone) => {
                const activities = template.activities.filter(
                  (activity) => activity.milestoneId === milestone.id
                );
                if (activities.length === 0) return null;
                return (
                  <div key={milestone.id}>
                    <p className="data-label">{milestone.title}</p>
                    <ul role="list" className="mt-2 flex flex-col gap-2">
                      {activities.map((activity) => (
                        <li
                          key={activity.id}
                          className="flex items-start gap-3 text-sm leading-relaxed text-ink-secondary"
                        >
                          <Check
                            size={16}
                            strokeWidth={2.5}
                            aria-hidden="true"
                            className="mt-1 shrink-0 text-accent-strong"
                          />
                          {activity.title}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* What happens when you select it */}
        <Card>
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
                <ListChecks size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2 className="font-display text-h3 font-bold text-ink">
                What happens when you use this template
              </h2>
            </div>
            <ol role="list" className="mt-5 flex flex-col gap-4">
              {[
                {
                  title: "You personalise your own copy",
                  body: "Rename it, rewrite the outcome, keep or drop milestones and activities, pick a rhythm and an optional target date. Nothing is saved until you confirm.",
                },
                {
                  title: "Your copy is saved to your account",
                  body: "It lives privately on your account — visible only to you, editable any time, and completely separate from the shared template everyone else sees.",
                },
                {
                  title: "You turn it into a Season when you're ready",
                  body: "Review everything once more before confirming, then the copy's milestones and activities become a real Season. One copy becomes exactly one Season — starting it again never duplicates anything.",
                },
              ].map((step, index) => (
                <li key={step.title} className="flex items-start gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-border bg-sky-soft font-display text-sm font-extrabold text-ink"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-ink">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Card>

        {/* Customisation */}
        <Card>
          <div className="flex items-start gap-4 p-6 sm:p-8">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
              <PencilRuler size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-h3 font-bold text-ink">
                What you can make yours
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Everything. When you use this template you personalise a copy:
                rename it, rewrite the outcome, keep or drop any milestone and
                activity, choose your planning rhythm and set your own target
                date. The original template stays untouched — it&rsquo;s a
                starting point, not a commitment.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </Container>
  );
}
