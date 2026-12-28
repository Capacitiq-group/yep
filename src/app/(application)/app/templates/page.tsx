import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";

import { PageHeader } from "@/components/layout/app/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { buttonStyles } from "@/components/ui/button";
import { SearchX } from "lucide-react";

import {
  featuredTemplates,
  filterTemplates,
  listTemplates,
  recentlyAddedTemplates,
} from "@/features/templates/library";
import { isTemplateCategoryId } from "@/features/templates/data/categories";
import type { TemplateCategoryId } from "@/features/templates/types";
import { BuildYourOwnCard } from "@/features/templates/components/build-your-own-card";
import { CategoryFilter } from "@/features/templates/components/category-filter";
import { TemplateCard } from "@/features/templates/components/template-card";
import { TemplateSearch } from "@/features/templates/components/template-search";
import { templatesNavItem } from "@/config/navigation";
import { listFavouriteSlugs } from "@/server/templates/service";
import { requireUser } from "@/server/auth/session";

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
    "The Template Library — real starting points for the things that matter to you. Browse, personalise and save; build your own any time.",
};

/**
 * Template Library (Stage 06) — the core browse-and-choose experience.
 *
 * Filtering is URL-driven (`?q=` from the search field, `?category=`
 * from the chips), so results are server-computed, shareable and
 * survive refreshes. Browsing never touches AI credits (product rule 2)
 * and never pretends a plan exists before the plan-building engine
 * ships: "Use this template" saves an honest, personalised selection.
 */
export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  // Session-dependent content renders at request time (see layout io() note).
  await io();
  const user = await requireUser("/app/templates");
  const favourites = await listFavouriteSlugs(user.id);
  const params = await searchParams;

  const query = params.q?.trim() ?? "";
  const category =
    params.category && isTemplateCategoryId(params.category)
      ? (params.category as TemplateCategoryId)
      : null;
  const filtersActive = Boolean(query || category);

  const results = filterTemplates({ query, category });

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <PageHeader
          title={templatesNavItem.title}
          description="Real starting points for the things that matter to you. Pick one, make it yours, and build on it when the plan builder arrives — or ignore every template and build your own."
        />

        {/* Search + category chips */}
        <div className="flex flex-col gap-5">
          <Suspense fallback={<div className="h-16" aria-hidden="true" />}>
            <TemplateSearch />
          </Suspense>
          <CategoryFilter activeCategory={category} query={query || null} />
        </div>

        {/* Build Your Own — always visible, honest about what it does */}
        <div className="max-w-md">
          <BuildYourOwnCard />
        </div>

        {filtersActive ? (
          <FilteredResults
            results={results}
            query={query}
            category={category}
            favourites={favourites}
          />
        ) : (
          <>
            {favourites.size > 0 ? (
              <TemplateSection
                title="Your favourites"
                description="Saved on your account — they stay with you on every device."
                templates={listTemplates().filter((template) =>
                  favourites.has(template.slug)
                )}
                favourites={favourites}
              />
            ) : null}

            <TemplateSection
              title="Featured templates"
              description="A few well-worn paths to start from."
              templates={featuredTemplates()}
              favourites={favourites}
            />

            <TemplateSection
              title="Recently added"
              description="The newest starting points in the library."
              templates={recentlyAddedTemplates(4)}
              favourites={favourites}
            />

            <TemplateSection
              title="The full library"
              description={`${listTemplates().length} templates across six categories — every one with real content inside.`}
              templates={listTemplates()}
              favourites={favourites}
            />
          </>
        )}
      </div>
    </Container>
  );
}

function TemplateSection({
  title,
  description,
  templates,
  favourites,
}: {
  title: string;
  description: string;
  templates: ReturnType<typeof listTemplates>;
  favourites: Set<string>;
}) {
  if (templates.length === 0) return null;
  return (
    <section aria-labelledby={`section-${title.replace(/\s+/g, "-").toLowerCase()}`}>
      <h2
        id={`section-${title.replace(/\s+/g, "-").toLowerCase()}`}
        className="font-display text-h2 font-extrabold text-ink"
      >
        {title}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
        {description}
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((template) => (
          <TemplateCard
            key={template.slug}
            template={template}
            favourite={favourites.has(template.slug)}
          />
        ))}
      </div>
    </section>
  );
}

function FilteredResults({
  results,
  query,
  category,
  favourites,
}: {
  results: ReturnType<typeof listTemplates>;
  query: string;
  category: TemplateCategoryId | null;
  favourites: Set<string>;
}) {
  const count = results.length;
  return (
    <section aria-label="Search and filter results">
      <h2 className="font-display text-h2 font-extrabold text-ink">
        {count === 0
          ? "No matching templates"
          : `${count} ${count === 1 ? "template" : "templates"}`}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
        {query
          ? `Results for “${query}”${category ? " in the selected category" : ""}.`
          : "Filtered results."}
      </p>

      {count === 0 ? (
        <Card className="mt-5">
          <EmptyState
            icon={SearchX}
            title="Nothing matches that yet"
            body="Try a shorter word, a different category, or clear the search. The library grows every update — and Build Your Own is always there in the meantime."
            action={
              <Link href="/app/templates" className={buttonStyles("primary", "md")}>
                Clear search and filters
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((template) => (
            <TemplateCard
              key={template.slug}
              template={template}
              favourite={favourites.has(template.slug)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
