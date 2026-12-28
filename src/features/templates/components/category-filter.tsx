import Link from "next/link";

import { templateCategories } from "@/features/templates/data/categories";
import { countTemplatesInCategory } from "@/features/templates/library";
import type { TemplateCategoryId } from "@/features/templates/types";
import { cn } from "@/lib/utils/cn";

/**
 * Category filter — server-rendered link chips driven by the `?category=`
 * query parameter. No client JavaScript, fully keyboard reachable, and
 * the active chip is marked with aria-current (state never relies on
 * colour alone).
 */

export interface CategoryFilterProps {
  activeCategory: TemplateCategoryId | null;
  /** Current search query so category switches preserve it. */
  query: string | null;
  /** Base pathname — defaults to the library page. */
  basePath?: string;
}

export function CategoryFilter({
  activeCategory,
  query,
  basePath = "/app/templates",
}: CategoryFilterProps) {
  function hrefFor(categoryId: TemplateCategoryId | null): string {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (categoryId) params.set("category", categoryId);
    const search = params.toString();
    return search ? `${basePath}?${search}` : basePath;
  }

  return (
    <nav aria-label="Template categories" className="flex flex-wrap gap-2">
      <FilterChip
        href={hrefFor(null)}
        active={activeCategory === null}
        current={activeCategory === null ? "page" : undefined}
      >
        All
      </FilterChip>
      {templateCategories.map((category) => {
        const Icon = category.icon;
        const count = countTemplatesInCategory(category.id);
        const active = activeCategory === category.id;
        return (
          <FilterChip
            key={category.id}
            href={hrefFor(category.id)}
            active={active}
            current={active ? "page" : undefined}
            aria-description={`${count} ${count === 1 ? "template" : "templates"}`}
          >
            <Icon size={14} strokeWidth={2.25} aria-hidden="true" className="shrink-0" />
            {category.name}
          </FilterChip>
        );
      })}
    </nav>
  );
}

function FilterChip({
  href,
  active,
  current,
  children,
  "aria-description": ariaDescription,
}: {
  href: string;
  active: boolean;
  current?: "page";
  children: React.ReactNode;
  "aria-description"?: string;
}) {
  return (
    <Link
      href={href}
      aria-current={current}
      aria-description={ariaDescription}
      className={cn(
        "inline-flex min-h-10 items-center gap-2 rounded-pill border px-4 text-sm font-bold transition-colors duration-(--duration-fast)",
        active
          ? "border-accent-border bg-accent text-accent-contrast"
          : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
      )}
    >
      {children}
    </Link>
  );
}
