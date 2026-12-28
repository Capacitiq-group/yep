import { describe, expect, it } from "vitest";

import { templates } from "@/features/templates/data/templates";
import { templateCategories, getTemplateCategory, isTemplateCategoryId } from "@/features/templates/data/categories";
import {
  countTemplatesInCategory,
  featuredTemplates,
  filterTemplates,
  getTemplate,
  isTemplateSlug,
  listTemplateCategories,
  listTemplates,
  recentlyAddedTemplates,
  templateStructure,
} from "@/features/templates/library";
import type { TemplateCategoryId } from "@/features/templates/types";

/**
 * Catalogue integrity (Stage 06). Every published template must carry
 * real, usable starting content — empty cards to inflate the catalogue
 * are explicitly prohibited. These tests make that a build-time fact.
 */

const REQUIRED_CATEGORY_IDS: TemplateCategoryId[] = [
  "money_finance",
  "education_learning",
  "business_career",
  "personal_development",
  "life_events",
  "wellbeing_relationships",
];

describe("template catalogue", () => {
  it("contains the required initial templates", () => {
    const slugs = templates.map((template) => template.slug);
    for (const slug of [
      "monthly-savings-plan",
      "personal-monthly-budget",
      "exam-preparation",
      "assignment-planner",
      "learn-a-new-skill",
      "start-a-business",
      "job-search-planner",
      "discover-my-talents",
      "personal-routine-reset",
      "obtain-my-driving-licence",
    ]) {
      expect(slugs, `missing required template: ${slug}`).toContain(slug);
    }
  });

  it("has unique slugs", () => {
    const slugs = templates.map((template) => template.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("resolves every slug through the library helpers", () => {
    for (const template of templates) {
      expect(getTemplate(template.slug)).toBe(template);
      expect(isTemplateSlug(template.slug)).toBe(true);
    }
    expect(isTemplateSlug("does-not-exist")).toBe(false);
    expect(getTemplate("does-not-exist")).toBeUndefined();
  });

  it("gives every template a name, purpose, description and outcome", () => {
    for (const template of templates) {
      expect(template.name.length).toBeGreaterThan(0);
      expect(template.purpose.length).toBeGreaterThan(0);
      // Real content, not placeholders.
      expect(template.description.length).toBeGreaterThan(60);
      expect(template.outcome.length).toBeGreaterThan(20);
      expect(template.addedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("gives every template meaningful milestones and activities", () => {
    for (const template of templates) {
      expect(
        template.milestones.length,
        `${template.slug} has no milestones`
      ).toBeGreaterThanOrEqual(3);
      expect(
        template.activities.length,
        `${template.slug} has no activities`
      ).toBeGreaterThanOrEqual(4);

      const milestoneIds = new Set(template.milestones.map((m) => m.id));
      expect(milestoneIds.size).toBe(template.milestones.length);
      for (const activity of template.activities) {
        expect(
          milestoneIds.has(activity.milestoneId),
          `${template.slug}: activity "${activity.id}" references unknown milestone "${activity.milestoneId}"`
        ).toBe(true);
      }
    }
  });

  it("uses snake_case ids unique within each template", () => {
    for (const template of templates) {
      const activityIds = template.activities.map((a) => a.id);
      expect(new Set(activityIds).size).toBe(activityIds.length);
      for (const id of [...activityIds, ...template.milestones.map((m) => m.id)]) {
        expect(id).toMatch(/^[a-z0-9_]{1,64}$/);
      }
    }
  });

  it("covers all six categories with at least one template each", () => {
    for (const categoryId of REQUIRED_CATEGORY_IDS) {
      expect(
        countTemplatesInCategory(categoryId),
        `category ${categoryId} has no templates`
      ).toBeGreaterThan(0);
    }
  });

  it("keeps featured a strict subset of the catalogue", () => {
    const featured = featuredTemplates();
    expect(featured.length).toBeGreaterThan(0);
    for (const template of featured) {
      expect(template.featured).toBe(true);
    }
  });

  it("orders the recently added rail by addedAt, newest first", () => {
    const recent = recentlyAddedTemplates(4);
    expect(recent.length).toBeLessThanOrEqual(4);
    const dates = recent.map((template) => template.addedAt);
    const sorted = [...dates].sort((a, b) => b.localeCompare(a));
    expect(dates).toEqual(sorted);
  });

  it("never suggests durations as mandatory deadlines", () => {
    for (const template of templates) {
      if (template.suggestedDuration) {
        expect(template.suggestedDuration.toLowerCase()).not.toMatch(
          /must|deadline|required|due by/
        );
      }
    }
  });
});

describe("template categories", () => {
  it("defines exactly the six required categories in order", () => {
    expect(templateCategories.map((category) => category.id)).toEqual(
      REQUIRED_CATEGORY_IDS
    );
    expect(listTemplateCategories()).toEqual(templateCategories);
  });

  it("gives every category a name, a description and an icon", () => {
    for (const category of templateCategories) {
      expect(category.name.length).toBeGreaterThan(0);
      expect(category.description.length).toBeGreaterThan(0);
      expect(category.icon).toBeDefined();
    }
  });

  it("resolves and validates category ids", () => {
    for (const category of templateCategories) {
      expect(getTemplateCategory(category.id)).toBe(category);
      expect(isTemplateCategoryId(category.id)).toBe(true);
    }
    expect(isTemplateCategoryId("not_a_category")).toBe(false);
  });
});

describe("template filtering", () => {
  it("returns everything when no filters are given", () => {
    expect(filterTemplates({})).toEqual(listTemplates());
    expect(filterTemplates({ query: "   " }).length).toBe(
      templates.length
    );
  });

  it("matches queries against name, purpose and description", () => {
    const savings = filterTemplates({ query: "savings" });
    expect(savings.map((t) => t.slug)).toContain("monthly-savings-plan");

    const exam = filterTemplates({ query: "exam" });
    expect(exam.map((t) => t.slug)).toContain("exam-preparation");

    // Description text also matches ("licence" appears in the driving
    // template's body and milestones).
    expect(filterTemplates({ query: "licence" }).length).toBeGreaterThan(0);
  });

  it("is case-insensitive and whitespace tolerant", () => {
    expect(filterTemplates({ query: "  EXAM  " }).map((t) => t.slug)).toEqual(
      filterTemplates({ query: "exam" }).map((t) => t.slug)
    );
  });

  it("returns no matches for gibberish and lets tests detect the empty state", () => {
    expect(filterTemplates({ query: "zzzzzz" })).toEqual([]);
  });

  it("filters by category", () => {
    const money = filterTemplates({ category: "money_finance" });
    expect(money.length).toBeGreaterThan(0);
    for (const template of money) {
      expect(template.categoryId).toBe("money_finance");
    }
  });

  it("combines query and category filters", () => {
    const results = filterTemplates({
      query: "budget",
      category: "education_learning",
    });
    expect(results).toEqual([]);
    const money = filterTemplates({
      query: "budget",
      category: "money_finance",
    });
    expect(money.map((t) => t.slug)).toContain("personal-monthly-budget");
  });

  it("reports the structure counts used on cards", () => {
    const template = getTemplate("exam-preparation")!;
    const structure = templateStructure(template);
    expect(structure.milestoneCount).toBe(template.milestones.length);
    expect(structure.activityCount).toBe(template.activities.length);
  });
});
