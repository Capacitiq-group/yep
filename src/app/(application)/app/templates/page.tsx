import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";

import { PageHeader } from "@/components/layout/app/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { SearchX, Sprout } from "lucide-react";

import {
  featuredTemplates,
  filterTemplates,
  getTemplate,
  listTemplates,
  recentlyAddedTemplates,
} from "@/features/templates/library";
import { isTemplateCategoryId } from "@/features/templates/data/categories";
import type { TemplateCategoryId, TemplateDefinition } from "@/features/templates/types";
import { BuildYourOwnCard } from "@/features/templates/components/build-your-own-card";
import { CategoryFilter } from "@/features/templates/components/category-filter";
import { TemplateCard } from "@/features/templates/components/template-card";
import { TemplateSearch } from "@/features/templates/components/template-search";
import { SelectionStatusControl } from "@/features/templates/components/selection-status-control";
import { templatesNavItem } from "@/config/navigation";
import { formatUserDate } from "@/features/settings/experience";
import { getPreferences } from "@/server/auth/profile-service";
import {
  listFavouriteSlugs,
  listRecentlyUsedTemplateIds,
  listTemplateSelections,
} from "@/server/templates/service";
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

type LibrarySort = "az" | "za" | "recent";

/**
 * Template Library — the core browse-and-choose experience.
 *
 * Filtering is URL-driven (`?q=` search, `?category=` chips,
 * `?favourites=1`, `?sort=`), so results are server-computed, shareable
 * and survive refreshes. The "Recently used" rail and the "My
 * personalised copies" section are derived from the user's real
 * selection rows — never invented. Browsing never touches AI credits
 * (product rule 2) and "Use this template" saves an honest,
 * personalised copy rather than pretending a plan exists.
 */
export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    favourites?: string;
    sort?: string;
  }>;
}) {
  // Session-dependent content renders at request time (see layout io() note).
  await io();
  const user = await requireUser("/app/templates");
  const favourites = await listFavouriteSlugs(user.id);
  const [selections, recentIds, preferences] = await Promise.all([
    listTemplateSelections(user.id),
    listRecentlyUsedTemplateIds(user.id, 4),
    getPreferences(user.id),
  ]);
  const params = await searchParams;

  const query = params.q?.trim() ?? "";
  const category =
    params.category && isTemplateCategoryId(params.category)
      ? (params.category as TemplateCategoryId)
      : null;
  const favouritesOnly = params.favourites === "1";
  const sort: LibrarySort =
    params.sort === "za" || params.sort === "recent" ? params.sort : "az";
  const filtersActive = Boolean(query || category || favouritesOnly || params.sort);

  const dateStyle = preferences?.date_style ?? "day_month_year";
  const encouragementOn = preferences?.motivational_messages ?? true;
  const activeCopies = selections.filter((selection) => selection.status !== "dismissed");

  const results = applyLibraryOrder(
    filterTemplates({ query, category }),
    favourites,
    favouritesOnly,
    sort
  );

  const recentlyUsed = recentIds
    .map((slug) => getTemplate(slug))
    .filter((template): template is TemplateDefinition => Boolean(template));

  return (
    <Container className="py-8 sm:py-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <PageHeader
          title={templatesNavItem.title}
          description="Real starting points for the things that matter to you. Pick one, make it yours, and turn it into a Season when you're ready — or ignore every template and build your own."
        />

        {encouragementOn ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-ink-secondary">
            <Sprout
              size={16}
              strokeWidth={2.25}
              aria-hidden="true"
              className="text-accent-strong"
            />
            Every seasoned starter began exactly here — one template, one
            honest first step.
          </p>
        ) : null}

        {/* My personalised copies — the user's own saved work */}
        {selections.length > 0 ? (
          <section aria-labelledby="section-my-copies">
            <h2
              id="section-my-copies"
              className="font-display text-h2 font-extrabold text-ink"
            >
              My personalised copies
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
              Every template you&rsquo;ve made yours. Copies stay private to
              your account; the originals in the library never change.
            </p>
            <div className="mt-5 flex flex-col gap-4">
              {selections.map((selection) => (
                <Card key={selection.id} className="p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-ink">{selection.planName}</p>
                        {selection.status === "converted" ? (
                          <Badge variant="positive">Became a Season</Badge>
                        ) : selection.status === "dismissed" ? (
                          <Badge variant="neutral">Dismissed</Badge>
                        ) : (
                          <Badge variant="accent">Ready to start</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-ink-secondary">
                        From &ldquo;{selection.templateName}&rdquo; ·{" "}
                        {formatUserDate(selection.createdAt, dateStyle) ?? "—"} ·{" "}
                        {selection.milestones.length}{" "}
                        {selection.milestones.length === 1 ? "milestone" : "milestones"}
                        {" · "}
                        {selection.activities.length}{" "}
                        {selection.activities.length === 1 ? "activity" : "activities"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {selection.status === "selected" ? (
                        <Link
                          href={`/app/seasons/new/template/${selection.id}`}
                          className={buttonStyles("primary", "sm")}
                        >
                          Start as a Season
                        </Link>
                      ) : null}
                      {selection.status !== "converted" ? (
                        <Link
                          href={`/app/templates/copies/${selection.id}`}
                          className={buttonStyles("secondary", "sm")}
                        >
                          Edit copy
                        </Link>
                      ) : (
                        <Link
                          href="/app/seasons"
                          className={buttonStyles("secondary", "sm")}
                        >
                          View in My Seasons
                        </Link>
                      )}
                      <SelectionStatusControl
                        selectionId={selection.id}
                        status={selection.status}
                      />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            {activeCopies.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">
                All your copies are dismissed. Restore one any time — nothing
                was deleted.
              </p>
            ) : null}
          </section>
        ) : null}

        {/* Search + category chips + filter row */}
        <div className="flex flex-col gap-5">
          <Suspense fallback={<div className="h-16" aria-hidden="true" />}>
            <TemplateSearch />
          </Suspense>
          <CategoryFilter activeCategory={category} query={query || null} />
          <FilterRow
            query={query}
            category={category}
            favouritesOnly={favouritesOnly}
            hasFavourites={favourites.size > 0}
            sort={sort}
          />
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
            favouritesOnly={favouritesOnly}
            sort={sort}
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

            {recentlyUsed.length > 0 ? (
              <TemplateSection
                title="Recently used"
                description="Templates you've personalised lately — easy to pick up again."
                templates={recentlyUsed}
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

/** Sort and favourites-only ordering over an already-filtered list. */
function applyLibraryOrder(
  templates: TemplateDefinition[],
  favourites: Set<string>,
  favouritesOnly: boolean,
  sort: LibrarySort
): TemplateDefinition[] {
  const filtered = favouritesOnly
    ? templates.filter((template) => favourites.has(template.slug))
    : templates;
  switch (sort) {
    case "za":
      return [...filtered].sort((a, b) => b.name.localeCompare(a.name));
    case "recent":
      return [...filtered].sort(
        (a, b) => b.addedAt.localeCompare(a.addedAt)
      );
    case "az":
    default:
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }
}

const sortOptions: Array<{ value: LibrarySort; label: string }> = [
  { value: "az", label: "A–Z" },
  { value: "za", label: "Z–A" },
  { value: "recent", label: "Recently added" },
];

function buildFilterHref(
  query: string,
  category: TemplateCategoryId | null,
  favouritesOnly: boolean,
  sort: LibrarySort,
  overrides: { favouritesOnly?: boolean; sort?: LibrarySort }
): string {
  const search = new URLSearchParams();
  if (query) search.set("q", query);
  if (category) search.set("category", category);
  const nextFavourites = overrides.favouritesOnly ?? favouritesOnly;
  if (nextFavourites) search.set("favourites", "1");
  const nextSort = overrides.sort ?? sort;
  if (nextSort !== "az") search.set("sort", nextSort);
  const qs = search.toString();
  return qs ? `/app/templates?${qs}` : "/app/templates";
}

function FilterRow({
  query,
  category,
  favouritesOnly,
  hasFavourites,
  sort,
}: {
  query: string;
  category: TemplateCategoryId | null;
  favouritesOnly: boolean;
  hasFavourites: boolean;
  sort: LibrarySort;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasFavourites ? (
        <Link
          href={buildFilterHref(query, category, favouritesOnly, sort, {
            favouritesOnly: !favouritesOnly,
          })}
          className={buttonStyles(favouritesOnly ? "secondary" : "outline", "sm")}
          aria-pressed={favouritesOnly}
        >
          Favourites only
        </Link>
      ) : null}
      {sortOptions.map((option) => (
        <Link
          key={option.value}
          href={buildFilterHref(query, category, favouritesOnly, sort, {
            sort: option.value,
          })}
          className={buttonStyles(sort === option.value ? "secondary" : "outline", "sm")}
          aria-pressed={sort === option.value}
        >
          {option.label}
        </Link>
      ))}
    </div>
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
  templates: TemplateDefinition[];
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
  favouritesOnly,
  sort,
  favourites,
}: {
  results: TemplateDefinition[];
  query: string;
  category: TemplateCategoryId | null;
  favouritesOnly: boolean;
  sort: LibrarySort;
  favourites: Set<string>;
}) {
  const count = results.length;
  const describing = [
    query ? `matching “${query}”` : null,
    category ? "in the selected category" : null,
    favouritesOnly ? "in your favourites" : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section aria-label="Search and filter results">
      <h2 className="font-display text-h2 font-extrabold text-ink">
        {count === 0
          ? "No matching templates"
          : `${count} ${count === 1 ? "template" : "templates"}`}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
        {describing
          ? `Results ${describing}, ordered ${sort === "recent" ? "by newest first" : sort === "za" ? "from Z to A" : "from A to Z"}.`
          : "Filtered results."}
      </p>

      {count === 0 ? (
        <Card className="mt-5">
          <EmptyState
            icon={SearchX}
            title="Nothing matches that yet"
            body={
              favouritesOnly && !query && !category
                ? "None of your favourites fit this view — favourite a few templates and they'll gather here."
                : "Try a shorter word, a different category, or clear the filters. The library grows every update — and Build Your Own is always there in the meantime."
            }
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
