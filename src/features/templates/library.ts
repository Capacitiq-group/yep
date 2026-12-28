import { templates } from "@/features/templates/data/templates";
import { templateCategories } from "@/features/templates/data/categories";
import type {
  TemplateCategory,
  TemplateCategoryId,
  TemplateDefinition,
} from "@/features/templates/types";

/**
 * Pure catalogue helpers for the Template Library (Stage 06).
 *
 * Everything here is synchronous and side-effect free so it can be
 * unit-tested directly and reused by pages, components and tests.
 * The catalogue itself is version-controlled seed data.
 */

const bySlug = new Map<string, TemplateDefinition>(
  templates.map((template) => [template.slug, template])
);

export function listTemplates(): TemplateDefinition[] {
  return templates;
}

export function getTemplate(slug: string): TemplateDefinition | undefined {
  return bySlug.get(slug);
}

export function isTemplateSlug(value: unknown): value is string {
  return typeof value === "string" && bySlug.has(value);
}

export function listTemplateCategories(): TemplateCategory[] {
  return templateCategories;
}

export interface TemplateFilters {
  /** Free-text query, matched against name, purpose and description. */
  query?: string;
  /** Restrict to one category. `null` and `undefined` both mean "all". */
  category?: TemplateCategoryId | null;
}

/** Normalize a search string: trimmed, lower-cased, folded to spaces. */
function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function filterTemplates(filters: TemplateFilters): TemplateDefinition[] {
  const query = normalize(filters.query ?? "");
  const category = filters.category;

  return templates.filter((template) => {
    if (category && template.categoryId !== category) return false;
    if (!query) return true;
    const haystack = normalize(
      [template.name, template.purpose, template.description].join(" ")
    );
    return haystack.includes(query);
  });
}

export function featuredTemplates(): TemplateDefinition[] {
  return templates.filter((template) => template.featured);
}

/**
 * The newest entries by `addedAt` (then by catalogue order), used for
 * the "recently added" rail. Returns up to `limit` templates.
 */
export function recentlyAddedTemplates(limit = 4): TemplateDefinition[] {
  return templates
    .map((template, index) => ({ template, index }))
    .sort(
      (a, b) =>
        b.template.addedAt.localeCompare(a.template.addedAt) || a.index - b.index
    )
    .slice(0, limit)
    .map(({ template }) => template);
}

export function countTemplatesInCategory(
  categoryId: TemplateCategoryId
): number {
  return templates.filter((template) => template.categoryId === categoryId)
    .length;
}

export interface TemplateStructure {
  milestoneCount: number;
  activityCount: number;
}

export function templateStructure(template: TemplateDefinition): TemplateStructure {
  return {
    milestoneCount: template.milestones.length,
    activityCount: template.activities.length,
  };
}
