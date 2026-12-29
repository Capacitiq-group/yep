import { describe, expect, it } from "vitest";

import {
  createSeasonSchema,
  createSeasonFromSelectionSchema,
  updateSeasonSchema,
  recordOutcomeSchema,
  plotTwistSchema,
  markWaitingSchema,
  detourSchema,
  saveWeeklyReviewSchema,
  activityPrioritySchema,
} from "@/lib/validation/seasons";

/**
 * Shared validation schemas for the planning engine (Stage 07). The
 * same rules run in the client forms and the server actions — these
 * tests pin the security-relevant boundaries.
 */

const validSeason = {
  title: "Get my driving licence",
  description: "",
  outcome: "",
  category: "life_events",
  customCategory: "",
  startDate: "2026-01-05",
  targetDate: "",
  submissionKey: "",
};

describe("createSeasonSchema", () => {
  it("accepts a minimal Season — no target date, no custom category", () => {
    const result = createSeasonSchema.safeParse(validSeason);
    expect(result.success).toBe(true);
  });

  it("requires a title and rejects over-length titles", () => {
    expect(createSeasonSchema.safeParse({ ...validSeason, title: "" }).success).toBe(false);
    expect(createSeasonSchema.safeParse({ ...validSeason, title: "x".repeat(161) }).success).toBe(false);
  });

  it("requires a custom category name when category is custom", () => {
    const result = createSeasonSchema.safeParse({ ...validSeason, category: "custom", customCategory: "" });
    expect(result.success).toBe(false);
    const named = createSeasonSchema.safeParse({ ...validSeason, category: "custom", customCategory: "Music" });
    expect(named.success).toBe(true);
  });

  it("rejects a target date before the start date", () => {
    const result = createSeasonSchema.safeParse({ ...validSeason, targetDate: "2026-01-01" });
    expect(result.success).toBe(false);
  });

  it("accepts a target date on or after the start date", () => {
    expect(createSeasonSchema.safeParse({ ...validSeason, targetDate: "2026-01-05" }).success).toBe(true);
    expect(createSeasonSchema.safeParse({ ...validSeason, targetDate: "2026-04-01" }).success).toBe(true);
  });

  it("rejects malformed dates and unknown categories", () => {
    expect(createSeasonSchema.safeParse({ ...validSeason, startDate: "05/01/2026" }).success).toBe(false);
    expect(createSeasonSchema.safeParse({ ...validSeason, category: "not_a_category" }).success).toBe(false);
  });

  it("caps starting milestones at 24 and requires non-empty strings", () => {
    const milestones = Array.from({ length: 24 }, (_, i) => `Milestone ${i + 1}`);
    expect(createSeasonSchema.safeParse({ ...validSeason, milestones }).success).toBe(true);
    expect(createSeasonSchema.safeParse({ ...validSeason, milestones: [...milestones, "one more"] }).success).toBe(false);
    expect(createSeasonSchema.safeParse({ ...validSeason, milestones: ["   "] }).success).toBe(false);
  });

  it("requires submissionKey to be a UUID when present", () => {
    expect(createSeasonSchema.safeParse({ ...validSeason, submissionKey: "not-a-uuid" }).success).toBe(false);
    expect(
      createSeasonSchema.safeParse({ ...validSeason, submissionKey: "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a" }).success
    ).toBe(true);
  });
});

describe("createSeasonFromSelectionSchema", () => {
  const validSelection = {
    ...validSeason,
    selectionId: "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a",
    milestones: ["Book the first lesson"],
    activities: [{ title: "Research driving schools", milestone: "Book the first lesson" }],
  };

  it("accepts a fully kept template selection", () => {
    expect(createSeasonFromSelectionSchema.safeParse(validSelection).success).toBe(true);
  });

  it("requires a valid selection id", () => {
    expect(createSeasonFromSelectionSchema.safeParse({ ...validSelection, selectionId: "nope" }).success).toBe(false);
  });

  it("caps activities at 64", () => {
    const activities = Array.from({ length: 64 }, (_, i) => ({ title: `Activity ${i}`, milestone: "" }));
    expect(createSeasonFromSelectionSchema.safeParse({ ...validSelection, activities }).success).toBe(true);
    expect(
      createSeasonFromSelectionSchema.safeParse({ ...validSelection, activities: [...activities, { title: "x", milestone: "" }] })
        .success
    ).toBe(false);
  });
});

describe("updateSeasonSchema", () => {
  it("extends the draft with seasonId and reviewDate", () => {
    const result = updateSeasonSchema.safeParse({
      ...validSeason,
      seasonId: "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a",
      reviewDate: "2026-02-01",
    });
    expect(result.success).toBe(true);
  });

  it("keeps enforcing the cross-field rules", () => {
    const result = updateSeasonSchema.safeParse({
      ...validSeason,
      category: "custom",
      customCategory: "",
      seasonId: "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a",
    });
    expect(result.success).toBe(false);
  });
});

describe("recordOutcomeSchema", () => {
  const activityId = "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a";

  it("accepts all four honest outcomes (partial with recorded content)", () => {
    for (const outcome of ["done", "couldnt", "done_differently"]) {
      expect(recordOutcomeSchema.safeParse({ activityId, outcome, note: "" }).success).toBe(true);
    }
    // partial demands at least one recorded detail (achieved/remaining/note).
    expect(
      recordOutcomeSchema.safeParse({ activityId, outcome: "partial", note: "", achieved: "Halfway there" }).success
    ).toBe(true);
  });

  it("rejects unknown outcomes (no silent auto-completion exists)", () => {
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "skipped", note: "" }).success).toBe(false);
  });

  it("requires partial progress to record content — what was achieved or remains", () => {
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "partial", note: "" }).success).toBe(false);
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "partial", achieved: "Read one page" }).success).toBe(true);
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "partial", remaining: "One chapter" }).success).toBe(true);
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "partial", note: "Halfway" }).success).toBe(true);
  });

  it("validates the optional reschedule date", () => {
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "couldnt", newDueDate: "2026-01-10" }).success).toBe(true);
    expect(recordOutcomeSchema.safeParse({ activityId, outcome: "couldnt", newDueDate: "tomorrow" }).success).toBe(false);
  });
});

describe("plotTwistSchema", () => {
  const seasonId = "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a";
  const activityId = "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4b";

  it("requires a summary of what changed", () => {
    expect(plotTwistSchema.safeParse({ seasonId, summary: "", dispositions: [] }).success).toBe(false);
    expect(plotTwistSchema.safeParse({ seasonId, summary: "Income changed", dispositions: [] }).success).toBe(true);
  });

  it("restricts dispositions to keep/postpone/drop", () => {
    expect(
      plotTwistSchema.safeParse({
        seasonId,
        summary: "Deadline moved",
        dispositions: [{ activityId, action: "postpone" }],
      }).success
    ).toBe(true);
    expect(
      plotTwistSchema.safeParse({
        seasonId,
        summary: "Deadline moved",
        dispositions: [{ activityId, action: "delete_forever" }],
      }).success
    ).toBe(false);
  });
});

describe("markWaitingSchema", () => {
  it("requires a reason and bounds the optional fields", () => {
    const activityId = "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a";
    expect(markWaitingSchema.safeParse({ activityId, reason: "" }).success).toBe(false);
    expect(markWaitingSchema.safeParse({ activityId, reason: "Waiting for a response" }).success).toBe(true);
    expect(markWaitingSchema.safeParse({ activityId, reason: "x".repeat(501) }).success).toBe(false);
    expect(markWaitingSchema.safeParse({ activityId, reason: "ok", involved: "City Driving School" }).success).toBe(true);
  });
});

describe("detourSchema", () => {
  it("requires the smaller step's title", () => {
    const activityId = "9f8b7c6d-5e4a-4b2c-8d0e-9f8b7c6d5e4a";
    expect(detourSchema.safeParse({ activityId, title: "" }).success).toBe(false);
    expect(detourSchema.safeParse({ activityId, title: "Open the study material" }).success).toBe(true);
  });
});

describe("saveWeeklyReviewSchema", () => {
  it("requires a valid week start", () => {
    expect(saveWeeklyReviewSchema.safeParse({ weekStart: "2026-01-05" }).success).toBe(true);
    expect(saveWeeklyReviewSchema.safeParse({ weekStart: "Monday" }).success).toBe(false);
  });
});

describe("activityPrioritySchema", () => {
  it("accepts exactly low/normal/high", () => {
    expect(activityPrioritySchema.safeParse("low").success).toBe(true);
    expect(activityPrioritySchema.safeParse("normal").success).toBe(true);
    expect(activityPrioritySchema.safeParse("high").success).toBe(true);
    expect(activityPrioritySchema.safeParse("urgent").success).toBe(false);
  });
});
