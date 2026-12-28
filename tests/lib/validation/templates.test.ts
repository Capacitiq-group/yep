import { describe, expect, it } from "vitest";

import {
  templateFavouriteSchema,
  templateSelectionSchema,
  validateSelectionBelongsToTemplate,
} from "@/lib/validation/templates";
import { getTemplate } from "@/features/templates/library";

/**
 * Validation schemas for the Template Library (Stage 06). These run
 * both client-side (UX) and server-side (security); the database check
 * constraints in migration 0004 backstop them.
 */

describe("templateSelectionSchema", () => {
  const valid = {
    templateId: "exam-preparation",
    planName: "Finals sprint",
    desiredOutcome: "Pass every module.",
    planningFrequency: "daily",
    targetDate: "2027-06-01",
    milestones: ["map_syllabus"],
    activities: ["list_topics"],
  };

  it("accepts a valid selection", () => {
    const result = templateSelectionSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it("accepts every optional field being empty or absent", () => {
    const result = templateSelectionSchema.safeParse({
      templateId: "exam-preparation",
      planName: "Exam prep",
      milestones: [],
      activities: [],
    });
    expect(result.success).toBe(true);
  });

  it("normalises the template id casing and whitespace", () => {
    const result = templateSelectionSchema.safeParse({
      ...valid,
      templateId: "  Exam-Preparation ",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.templateId).toBe("exam-preparation");
  });

  it("rejects unknown templates and malformed ids", () => {
    for (const templateId of ["", "Not A Slug!", "../etc/passwd", "x".repeat(81)]) {
      const result = templateSelectionSchema.safeParse({ ...valid, templateId });
      expect(result.success, `should reject: ${templateId}`).toBe(false);
    }
  });

  it("rejects empty or oversized plan names", () => {
    expect(
      templateSelectionSchema.safeParse({ ...valid, planName: "   " }).success
    ).toBe(false);
    expect(
      templateSelectionSchema.safeParse({ ...valid, planName: "x".repeat(121) })
        .success
    ).toBe(false);
  });

  it("rejects oversized outcomes", () => {
    expect(
      templateSelectionSchema.safeParse({
        ...valid,
        desiredOutcome: "x".repeat(2001),
      }).success
    ).toBe(false);
  });

  it("rejects invalid planning frequencies", () => {
    expect(
      templateSelectionSchema.safeParse({
        ...valid,
        planningFrequency: "hourly",
      }).success
    ).toBe(false);
  });

  it("rejects malformed target dates", () => {
    expect(
      templateSelectionSchema.safeParse({ ...valid, targetDate: "01/06/2027" })
        .success
    ).toBe(false);
    expect(
      templateSelectionSchema.safeParse({ ...valid, targetDate: "not-a-date" })
        .success
    ).toBe(false);
  });

  it("rejects malformed milestone/activity ids", () => {
    expect(
      templateSelectionSchema.safeParse({
        ...valid,
        milestones: ["Bad Id!"],
      }).success
    ).toBe(false);
  });
});

describe("templateFavouriteSchema", () => {
  it("accepts a real slug and rejects junk", () => {
    expect(
      templateFavouriteSchema.safeParse({ templateId: "monthly-savings-plan" })
        .success
    ).toBe(true);
    expect(templateFavouriteSchema.safeParse({ templateId: "" }).success).toBe(
      false
    );
    expect(
      templateFavouriteSchema.safeParse({ templateId: "drop table" }).success
    ).toBe(false);
  });
});

describe("validateSelectionBelongsToTemplate", () => {
  const template = getTemplate("exam-preparation")!;

  it("accepts ids that belong to the template", () => {
    const input = templateSelectionSchema.parse({
      templateId: "exam-preparation",
      planName: "Finals",
      milestones: [template.milestones[0].id],
      activities: [template.activities[0].id],
    });
    expect(validateSelectionBelongsToTemplate(input, template)).toEqual({
      ok: true,
    });
  });

  it("rejects ids from another template", () => {
    const other = getTemplate("monthly-savings-plan")!;
    const input = {
      templateId: "exam-preparation",
      planName: "Mixed",
      milestones: [other.milestones[0].id],
      activities: [],
    };
    const result = validateSelectionBelongsToTemplate(input, template);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/milestone/i);
  });

  it("rejects a mismatched template id", () => {
    const result = validateSelectionBelongsToTemplate(
      { templateId: "monthly-savings-plan", planName: "X", milestones: [], activities: [] },
      template
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/doesn't exist/);
  });
});
