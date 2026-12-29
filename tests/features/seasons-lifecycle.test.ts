import { describe, expect, it } from "vitest";

import {
  ALLOWED_SEASON_TRANSITIONS,
  canTransitionSeason,
  outcomeMeta,
  outcomeOrder,
  seasonStatusMeta,
  timelineEventMeta,
  activityStatusMeta,
} from "@/features/seasons/lifecycle";
import { seasonCategories, getSeasonCategory } from "@/features/seasons/types";
import type { SeasonStatus } from "@/features/seasons/types";

/**
 * Lifecycle rules (Stage 07 §15) and honest-outcome behaviour (§18) —
 * the invariants the service layer and the UI both depend on.
 */

const ALL: SeasonStatus[] = ["draft", "active", "paused", "waiting", "completed", "archived", "abandoned"];

describe("season lifecycle transitions", () => {
  it("defines exactly the seven documented states with human copy", () => {
    expect(Object.keys(seasonStatusMeta).sort()).toEqual([...ALL].sort());
    for (const status of ALL) {
      expect(seasonStatusMeta[status].label.length).toBeGreaterThan(0);
      expect(seasonStatusMeta[status].description.length).toBeGreaterThan(0);
    }
  });

  it("lets a draft start, be set down, or be archived", () => {
    expect(canTransitionSeason("draft", "active")).toBe(true);
    expect(canTransitionSeason("draft", "abandoned")).toBe(true);
    expect(canTransitionSeason("draft", "archived")).toBe(true);
  });

  it("a paused Season never reads as active: it resumes deliberately", () => {
    expect(canTransitionSeason("paused", "active")).toBe(true);
    // A paused season cannot jump into other states — no contradictions.
    expect(canTransitionSeason("paused", "completed")).toBe(false);
    expect(canTransitionSeason("paused", "waiting")).toBe(false);
    expect(canTransitionSeason("paused", "draft")).toBe(false);
    expect(canTransitionSeason("paused", "archived")).toBe(false);
  });

  it("waiting is distinguishable from paused: both return to active", () => {
    expect(canTransitionSeason("waiting", "active")).toBe(true);
    expect(canTransitionSeason("waiting", "paused")).toBe(false);
    expect(seasonStatusMeta.waiting.description).not.toBe(seasonStatusMeta.paused.description);
  });

  it("a completed Season keeps its history and may be revisited or archived", () => {
    expect(canTransitionSeason("completed", "active")).toBe(true);
    expect(canTransitionSeason("completed", "archived")).toBe(true);
    expect(canTransitionSeason("completed", "abandoned")).toBe(false);
    expect(canTransitionSeason("completed", "paused")).toBe(false);
  });

  it("an abandoned Season retains history and can be picked back up", () => {
    expect(canTransitionSeason("abandoned", "active")).toBe(true);
    expect(canTransitionSeason("abandoned", "archived")).toBe(true);
    expect(canTransitionSeason("abandoned", "completed")).toBe(false);
  });

  it("archived is terminal in the product (records stay intact)", () => {
    for (const status of ALL) {
      expect(canTransitionSeason("archived", status)).toBe(false);
    }
  });

  it("every transition target is itself a valid status", () => {
    for (const [from, targets] of Object.entries(ALLOWED_SEASON_TRANSITIONS)) {
      expect(ALL).toContain(from as SeasonStatus);
      for (const target of targets) {
        expect(ALL).toContain(target);
        expect(canTransitionSeason(target, target)).toBe(false);
      }
    }
  });
});

describe("completion outcomes", () => {
  it("defines exactly the four honest outcomes", () => {
    expect(outcomeOrder).toEqual(["done", "done_differently", "partial", "couldnt"]);
    expect(Object.keys(outcomeMeta).sort()).toEqual(["couldnt", "done", "done_differently", "partial"].sort());
  });

  it("done and done_differently close the activity", () => {
    expect(outcomeMeta.done.closesActivity).toBe(true);
    expect(outcomeMeta.done_differently.closesActivity).toBe(true);
  });

  it("couldn't and partial keep the activity open — honestly", () => {
    expect(outcomeMeta.couldnt.closesActivity).toBe(false);
    expect(outcomeMeta.partial.closesActivity).toBe(false);
  });

  it("uses shame-free copy throughout", () => {
    const copy = Object.values(outcomeMeta).map((meta) => `${meta.label} ${meta.description}`.toLowerCase());
    for (const text of copy) {
      // Shaming patterns — never addressed directly at the user.
      expect(text).not.toContain("you failed");
      expect(text).not.toContain("punish");
      expect(text).not.toContain("streak");
      expect(text).not.toContain("shame on");
    }
  });
});

describe("activity statuses", () => {
  it("waiting is visibly distinct from todo and paused", () => {
    expect(activityStatusMeta.waiting.label).toMatch(/waiting/i);
    expect(activityStatusMeta.waiting.label).not.toBe(activityStatusMeta.todo.label);
    expect(activityStatusMeta.waiting.label).not.toBe(activityStatusMeta.paused.label);
  });
});

describe("timeline event metadata", () => {
  it("covers every event the engine records", () => {
    const events = [
      "season_created", "milestone_completed", "activity_completed", "partial_progress",
      "season_paused", "season_resumed", "season_completed", "season_reopened",
      "season_abandoned", "plan_adjusted", "weekly_review_saved",
    ];
    for (const event of events) {
      expect(timelineEventMeta[event], `missing meta for ${event}`).toBeTruthy();
    }
  });
});

describe("categories", () => {
  it("shares the six template categories plus Custom", () => {
    expect(seasonCategories.map((c) => c.id)).toEqual([
      "money_finance",
      "education_learning",
      "business_career",
      "personal_development",
      "life_events",
      "wellbeing_relationships",
      "custom",
    ]);
  });

  it("falls back to Custom for unknown ids (never throws)", () => {
    expect(getSeasonCategory("custom").name).toBe("Custom");
    expect(getSeasonCategory("made-up" as never).id).toBe("custom");
  });
});
