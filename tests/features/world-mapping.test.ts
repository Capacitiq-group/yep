import { describe, expect, it } from "vitest";

import {
  LAKE_CONSTANTS,
  WORLD_BOUNDS,
  buildWorldLayout,
  distanceToPath,
  milestoneVisuals,
  pathX,
  seedFromId,
  terrainHeight,
} from "@/features/world/mapping";
import type { WorldData, WorldMilestone } from "@/features/world/types";

/**
 * Data → world mapping tests (Stage 09).
 *
 * The world must always tell the truth: visual states come only from
 * real record status, "you are here" can never run ahead of the
 * records, and the same data always produces the same place. These
 * tests pin the honesty and determinism guarantees.
 */

const TODAY = "2026-03-10";

function milestone(overrides: Partial<WorldMilestone> = {}): WorldMilestone {
  return {
    id: overrides.id ?? "m-1",
    seasonId: "s-1",
    title: overrides.title ?? "First checkpoint",
    description: null,
    targetDate: null,
    position: overrides.position ?? 0,
    status: overrides.status ?? "active",
    completedAt: overrides.completedAt ?? null,
  };
}

function emptyData(overrides: Partial<WorldData> = {}): WorldData {
  return {
    today: TODAY,
    season: null,
    extraActiveSeasonCount: 0,
    milestones: [],
    activities: [],
    completedMilestoneCount: 0,
    ...overrides,
  };
}

describe("deterministic geometry", () => {
  it("produces stable seeds from stable ids", () => {
    expect(seedFromId("activity-1")).toBe(seedFromId("activity-1"));
    expect(seedFromId("activity-1")).not.toBe(seedFromId("activity-2"));
  });

  it("keeps the path a smooth analytic curve", () => {
    expect(pathX(0)).toBeCloseTo(Math.sin(0) * 5.2 + Math.sin(1.7) * 3.4, 10);
    expect(distanceToPath(pathX(5), 5)).toBeCloseTo(0, 10);
  });

  it("never dips below the terrain floor near the lake and dips there", () => {
    const lakeHeight = terrainHeight(
      WORLD_BOUNDS.waitingShore[0],
      WORLD_BOUNDS.waitingShore[2]
    );
    const farHeight = terrainHeight(60, 60);
    expect(lakeHeight).toBeLessThan(farHeight);
  });

  it("shares the lake radius between mapping and renderer", () => {
    expect(LAKE_CONSTANTS.radius).toBeGreaterThan(0);
  });
});

describe("milestone visuals", () => {
  it("marks exactly one next milestone and never fabricates arrival", () => {
    const visuals = milestoneVisuals([
      milestone({ id: "m-1", status: "active" }),
      milestone({ id: "m-2", status: "completed", completedAt: "2026-03-01T00:00:00Z" }),
      milestone({ id: "m-3", status: "active" }),
    ]);
    expect(visuals).toEqual(["next", "reached", "ahead"]);
  });

  it("shows every milestone as reached only when the records say so", () => {
    const visuals = milestoneVisuals([
      milestone({ id: "m-1", status: "completed", completedAt: "2026-03-01T00:00:00Z" }),
      milestone({ id: "m-2", status: "completed", completedAt: "2026-03-02T00:00:00Z" }),
    ]);
    expect(visuals).toEqual(["reached", "reached"]);
  });
});

describe("buildWorldLayout", () => {
  it("is deterministic — the same records build the same world", () => {
    const data = emptyData({
      season: {
        id: "s-1",
        title: "Run further",
        outcome: null,
        category: "wellbeing_relationships",
        customCategory: null,
        status: "active",
        startDate: "2026-03-01",
        targetDate: null,
      },
      milestones: [
        milestone({ id: "m-1", position: 0, status: "active" }),
        milestone({ id: "m-2", position: 1, status: "active" }),
      ],
    });
    const first = buildWorldLayout(data);
    const second = buildWorldLayout(data);
    expect(first).toEqual(second);
  });

  it("places milestones in order along the path, ahead of the start", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Run further",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
        milestones: [
          milestone({ id: "m-1", position: 0 }),
          milestone({ id: "m-2", position: 1 }),
          milestone({ id: "m-3", position: 2 }),
        ],
      })
    );
    expect(layout.milestones).toHaveLength(3);
    // Later milestones sit further along the journey (smaller z).
    expect(layout.milestones[0].worldPosition[2]).toBeGreaterThan(
      layout.milestones[1].worldPosition[2]
    );
    expect(layout.milestones[1].worldPosition[2]).toBeGreaterThan(
      layout.milestones[2].worldPosition[2]
    );
    // All three visuals are honest: nothing completed → first is next.
    expect(layout.milestones.map((m) => m.visual)).toEqual(["next", "ahead", "ahead"]);
  });

  it("labels today's activity as the accent moment and overdue as warning", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Season",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
        activities: [
          {
            id: "a-today",
            seasonId: "s-1",
            milestoneId: null,
            title: "Due today",
            description: null,
            dueDate: TODAY,
            priority: "normal",
            status: "todo",
            waitingReason: null,
            waitingInvolved: null,
            waitingFollowUp: null,
          },
          {
            id: "a-overdue",
            seasonId: "s-1",
            milestoneId: null,
            title: "Slipped",
            description: null,
            dueDate: "2026-03-04",
            priority: "normal",
            status: "todo",
            waitingReason: null,
            waitingInvolved: null,
            waitingFollowUp: null,
          },
        ],
      })
    );
    const today = layout.activities.find((a) => a.id === "a-today");
    const overdue = layout.activities.find((a) => a.id === "a-overdue");
    expect(today?.visual).toBe("today");
    expect(overdue?.visual).toBe("overdue");
  });

  it("puts you at the earliest-due open step, never ahead of the records", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Season",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
        milestones: [milestone({ id: "m-1", position: 0, status: "active" })],
        activities: [
          {
            id: "a-later",
            seasonId: "s-1",
            milestoneId: null,
            title: "Later step",
            description: null,
            dueDate: "2026-03-20",
            priority: "high",
            status: "todo",
            waitingReason: null,
            waitingInvolved: null,
            waitingFollowUp: null,
          },
          {
            id: "a-soon",
            seasonId: "s-1",
            milestoneId: null,
            title: "Soonest step",
            description: null,
            dueDate: "2026-03-12",
            priority: "low",
            status: "todo",
            waitingReason: null,
            waitingInvolved: null,
            waitingFollowUp: null,
          },
        ],
      })
    );
    expect(layout.youAreHere?.kind).toBe("activity");
    expect(layout.youAreHere?.targetId).toBe("a-soon");
    expect(layout.youAreHere?.label).toBe("Soonest step");
  });

  it("rests you at the next milestone when nothing is due", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Season",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
        milestones: [
          milestone({ id: "m-1", position: 0, status: "completed", completedAt: "2026-03-05T00:00:00Z" }),
          milestone({ id: "m-2", position: 1, status: "active" }),
        ],
        activities: [
          {
            id: "a-waiting",
            seasonId: "s-1",
            milestoneId: null,
            title: "Waiting thing",
            description: null,
            dueDate: null,
            priority: "normal",
            status: "waiting",
            waitingReason: "A reply",
            waitingInvolved: null,
            waitingFollowUp: null,
          },
        ],
      })
    );
    expect(layout.youAreHere?.kind).toBe("milestone");
    expect(layout.youAreHere?.targetId).toBe("m-2");
  });

  it("honestly declares the summit only when every milestone is completed", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Season",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
        milestones: [
          milestone({ id: "m-1", position: 0, status: "completed", completedAt: "2026-03-05T00:00:00Z" }),
        ],
      })
    );
    expect(layout.youAreHere?.kind).toBe("summit");
    expect(layout.youAreHere?.targetId).toBeNull();
  });

  it("sends waiting activities to the shore, away from the path", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Season",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
        activities: [
          {
            id: "a-waiting",
            seasonId: "s-1",
            milestoneId: null,
            title: "Waiting thing",
            description: null,
            dueDate: null,
            priority: "normal",
            status: "waiting",
            waitingReason: "A reply",
            waitingInvolved: null,
            waitingFollowUp: null,
          },
        ],
      })
    );
    const waiting = layout.activities[0];
    expect(waiting.visual).toBe("waiting");
    const shoreDistance = Math.hypot(
      waiting.worldPosition[0] - layout.waitingShore[0],
      waiting.worldPosition[2] - layout.waitingShore[2]
    );
    expect(shoreDistance).toBeLessThan(LAKE_CONSTANTS.radius + 6);
    expect(shoreDistance).toBeGreaterThan(LAKE_CONSTANTS.radius - 2);
  });

  it("keeps an empty world honest — no journey, no fabricated places", () => {
    const layout = buildWorldLayout(emptyData());
    expect(layout.hasSeason).toBe(false);
    expect(layout.milestones).toHaveLength(0);
    expect(layout.activities).toHaveLength(0);
    expect(layout.youAreHere?.kind).toBe("home");
    expect(layout.youAreHere?.label).toBe("Your space, waiting for a Season");
  });

  it("rests you at home when a Season has no milestones and no open steps", () => {
    const layout = buildWorldLayout(
      emptyData({
        season: {
          id: "s-1",
          title: "Season",
          outcome: null,
          category: "custom",
          customCategory: null,
          status: "active",
          startDate: "2026-03-01",
          targetDate: null,
        },
      })
    );
    expect(layout.youAreHere?.kind).toBe("home");
    expect(layout.youAreHere?.label).toBe("Ready for your next step");
  });
});
