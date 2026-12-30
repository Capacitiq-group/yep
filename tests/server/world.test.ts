import { beforeEach, describe, expect, it, vi } from "vitest";

import { getWorldData, WORLD_ACTIVITY_CAP, WORLD_WAITING_CAP } from "@/server/seasons/world";
import { buildFakeClient, type FakeClient, type Row } from "../stubs/fake-supabase";

/**
 * World data service tests (Stage 09). Supabase is mocked at the
 * client boundary so the REAL service code runs against a predictable
 * store: only the caller's own rows (RLS mirror), only active Seasons,
 * honest caps, and no fabricated content anywhere.
 */

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const SEASON = "33333333-3333-4333-8333-333333333333";
const SEASON_OLD = "34333333-3333-4333-8333-333333333334";
const SEASON_OTHER = "35333333-3333-4333-8333-333333333335";

const holder: { client: FakeClient | null } = { client: null };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}));

beforeEach(() => {
  holder.client = buildFakeClient({ tables: {} });
});

function seasonRow(overrides: Partial<Row> = {}): Row {
  return {
    id: SEASON,
    user_id: UID,
    title: "Get my driving licence",
    description: null,
    outcome: "Full licence in hand",
    category: "life_events",
    custom_category: null,
    start_date: "2026-01-05",
    target_date: null,
    review_date: null,
    status: "active",
    template_id: null,
    template_selection_id: null,
    completed_at: null,
    created_at: "2026-01-05T00:00:00Z",
    updated_at: "2026-03-08T00:00:00Z",
    ...overrides,
  };
}

function activityRow(overrides: Partial<Row> = {}): Row {
  return {
    id: `a-${Math.random().toString(36).slice(2, 8)}`,
    season_id: SEASON,
    milestone_id: null,
    parent_activity_id: null,
    title: "A step",
    description: null,
    due_date: "2026-03-11",
    estimated_minutes: null,
    priority: "normal",
    status: "todo",
    position: 0,
    completed_at: null,
    user_id: UID,
    ...overrides,
  };
}

describe("getWorldData", () => {
  it("returns an honest empty world when nothing is active", async () => {
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: { seasons: [seasonRow({ status: "paused" })] },
    });
    const world = await getWorldData(UID, "Africa/Johannesburg");
    expect(world.season).toBeNull();
    expect(world.milestones).toEqual([]);
    expect(world.activities).toEqual([]);
    expect(world.extraActiveSeasonCount).toBe(0);
  });

  it("uses the most recently updated active Season and counts the rest", async () => {
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: {
        seasons: [
          seasonRow({ id: SEASON_OLD, updated_at: "2026-03-01T00:00:00Z" }),
          seasonRow({ id: SEASON }),
        ],
      },
    });
    const world = await getWorldData(UID, null);
    expect(world.season?.id).toBe(SEASON);
    expect(world.extraActiveSeasonCount).toBe(1);
  });

  it("never leaks another user's Seasons (the RLS mirror)", async () => {
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: {
        seasons: [
          seasonRow({ id: SEASON_OTHER, user_id: OTHER }),
          seasonRow({ id: SEASON }),
        ],
      },
    });
    const world = await getWorldData(UID, null);
    expect(world.season?.id).toBe(SEASON);
  });

  it("carries milestones with real status and completion counts", async () => {
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: {
        seasons: [seasonRow()],
        season_milestones: [
          {
            id: "m-1",
            season_id: SEASON,
            user_id: UID,
            title: "Theory test passed",
            description: null,
            target_date: null,
            position: 0,
            status: "completed",
            completed_at: "2026-02-20T00:00:00Z",
          },
          {
            id: "m-2",
            season_id: SEASON,
            user_id: UID,
            title: "Road test booked",
            description: null,
            target_date: "2026-04-01",
            position: 1,
            status: "active",
            completed_at: null,
          },
        ],
      },
    });
    const world = await getWorldData(UID, null);
    expect(world.milestones).toHaveLength(2);
    expect(world.completedMilestoneCount).toBe(1);
    expect(world.milestones[0].status).toBe("completed");
    expect(world.milestones[1].targetDate).toBe("2026-04-01");
  });

  it("caps the world's open steps (todo overflow never floods the world)", async () => {
    const many = Array.from({ length: WORLD_ACTIVITY_CAP + 4 }, (_, i) =>
      activityRow({ id: `a-open-${i}`, title: `Step ${i}`, due_date: "2026-03-11", status: "todo" })
    );
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: {
        seasons: [seasonRow()],
        season_activities: many,
      },
    });
    const world = await getWorldData(UID, null);
    expect(world.activities.filter((a) => a.status === "todo").length).toBe(WORLD_ACTIVITY_CAP);
    expect(world.activities.every((a) => a.seasonId === SEASON)).toBe(true);
    expect(world.activities.every((a) => a.waitingReason === null)).toBe(true);
  });

  it("caps waiting entries and attaches the waiting records honestly", async () => {
    const many = Array.from({ length: WORLD_ACTIVITY_CAP }, (_, i) =>
      activityRow({ id: `a-open-${i}`, title: `Step ${i}`, due_date: "2026-03-11", status: "todo" })
    );
    // Real DB orders due_date with nulls LAST; a far-future date
    // emulates that so the dated todo rows arrive first.
    const waiting = Array.from({ length: WORLD_WAITING_CAP + 4 }, (_, i) =>
      activityRow({ id: `a-wait-${i}`, title: `Waiting ${i}`, due_date: "9999-12-31", status: "waiting" })
    );
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: {
        seasons: [seasonRow()],
        season_activities: [...many, ...waiting],
        activity_waiting_on: waiting.slice(0, WORLD_WAITING_CAP + 4).map((row, i) => ({
          id: `w-${i}`,
          activity_id: row.id as string,
          user_id: UID,
          reason: `Reason ${i}`,
          involved: "Someone",
          expected_follow_up: null,
          status: "waiting",
          created_at: "2026-03-09T00:00:00Z",
        })),
      },
    });
    const world = await getWorldData(UID, null);
    const todo = world.activities.filter((a) => a.status === "todo");
    const waitingActivities = world.activities.filter((a) => a.status === "waiting");
    expect(todo.length).toBe(WORLD_ACTIVITY_CAP);
    expect(waitingActivities.length).toBe(WORLD_WAITING_CAP);
    expect(waitingActivities.every((a) => a.waitingReason?.startsWith("Reason "))).toBe(true);
    expect(waitingActivities.every((a) => a.waitingInvolved === "Someone")).toBe(true);
    expect(todo.every((a) => a.waitingReason === null)).toBe(true);
  });

  it("excludes activities of other Seasons and other users", async () => {
    holder.client = buildFakeClient({
      authUserId: UID,
      tables: {
        seasons: [seasonRow()],
        season_activities: [
          activityRow({ id: "a-mine", season_id: SEASON }),
          activityRow({ id: "a-other-season", season_id: SEASON_OLD }),
          activityRow({ id: "a-other-user", season_id: SEASON, user_id: OTHER }),
        ],
      },
    });
    const world = await getWorldData(UID, null);
    expect(world.activities).toHaveLength(1);
    expect(world.activities[0].id).toBe("a-mine");
  });
});
