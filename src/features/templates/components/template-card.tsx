import Link from "next/link";

import { FavouriteButton } from "@/features/templates/components/favourite-button";
import { getTemplateCategory } from "@/features/templates/data/categories";
import { templateStructure } from "@/features/templates/library";
import type { TemplateDefinition } from "@/features/templates/types";
import { Card } from "@/components/ui/card";

/**
 * Template card — the catalogue's unit of browsing. Communicates name,
 * category, purpose, the outcome the user works towards and a small
 * honest indicator of the template's structure. The stretched link
 * opens the preview; the favourite button sits above it and stays
 * independently clickable.
 */

export interface TemplateCardProps {
  template: TemplateDefinition;
  favourite: boolean;
  /** Hide the favourite control (e.g. signed-out contexts — unused today). */
  hideFavourite?: boolean;
}

const MAX_STRUCTURE_SEGMENTS = 6;

export function TemplateCard({ template, favourite }: TemplateCardProps) {
  const category = getTemplateCategory(template.categoryId);
  const CategoryIcon = category.icon;
  const { milestoneCount, activityCount } = templateStructure(template);
  const segments = Math.min(milestoneCount, MAX_STRUCTURE_SEGMENTS);

  return (
    <Card interactive className="group relative flex h-full flex-col">
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-sky-border bg-sky-soft px-3 py-1 text-xs font-bold text-ink">
            <CategoryIcon size={14} strokeWidth={2.25} aria-hidden="true" />
            {category.name}
          </span>
          <span className="relative z-10 -m-1">
            <FavouriteButton
              templateId={template.slug}
              templateName={template.name}
              initialFavourite={favourite}
            />
          </span>
        </div>

        <h3 className="mt-4 font-display text-h3 font-bold text-ink">
          <Link
            href={`/app/templates/${template.slug}`}
            className="after:absolute after:inset-0 after:rounded-card"
          >
            {template.name}
          </Link>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {template.purpose}
        </p>
        <p className="mt-3 text-sm font-bold leading-relaxed text-ink">
          Towards: {template.outcome}
        </p>

        {/* Flexible spacer pins the structure footer to the card's
            bottom, whatever the text height above it. */}
        <div aria-hidden="true" className="flex-1" />

        {/* Structure indicator: one segment per milestone (capped), plus
            the honest counts. Decorative dots are aria-hidden — the
            text carries the meaning. */}
        <div className="mt-6 flex items-center gap-3 border-t border-divider pt-4">
          <span
            aria-hidden="true"
            className="flex shrink-0 gap-1"
          >
            {Array.from({ length: segments }).map((_, index) => (
              <span
                key={index}
                className="h-1.5 w-5 rounded-pill bg-accent-strong"
              />
            ))}
          </span>
          <p className="text-xs font-bold text-ink-secondary">
            {milestoneCount} {milestoneCount === 1 ? "milestone" : "milestones"}
            {" \u00b7 "}
            {activityCount} {activityCount === 1 ? "activity" : "activities"}
          </p>
        </div>
      </div>
    </Card>
  );
}
