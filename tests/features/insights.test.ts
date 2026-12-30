import { describe, expect, it } from "vitest";

import { computeInsights } from "@/features/insights/compute";
import { parseStoryFilters } from "@/features/insights/story-filters";

const empty = { seasons: [], activities: [], outcomes: [], milestones: [], waiting: [], changes: [] };

describe("computeInsights", () => {
  it("claims nothing without data", () => {
    expect(computeInsights(empty, "2026-12-30").sections.every((s) => s.lines.length === 0)).toBe(true);
  });
  it("counts a return after a 14-day gap, not 13", () => {
    const outcomes = ["2026-11-01", "2026-11-14", "2026-11-28"].map((scene_date) => ({ activity_id: "a", outcome: "done", scene_date }));
    const text = JSON.stringify(computeInsights({ ...empty, outcomes }, "2026-12-30"));
    expect(text).toContain("came back 1 time ");
  });
});

describe("parseStoryFilters", () => {
  it("drops bad input and filter syntax", () => {
    const f = parseStoryFilters({ season: "x", from: "soon", q: "a,b)" });
    expect(f).toMatchObject({ season: "", from: "", q: "a b" });
  });
});
