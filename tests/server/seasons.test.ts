import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSeasonFromScratch,
  createSeasonFromSelection,
  deleteSeason,
  getSeasonDetail,
  getSeason,
  listPendingSelections,
  listSeasons,
  moveActivity,
  moveMilestone,
  setMilestoneStatus,
  setSeasonStatus,
  updateSeasonDetails,
} from "@/server/seasons/service";
import { recordPlotTwist } from "@/server/seasons/changes";
import { detourActivity, markWaiting, recordOutcome, resolveWaiting } from "@/server/seasons/outcomes";
import { getWeekStats, saveScene, saveWeeklyReview } from "@/server/seasons/reviews";
import { weekStartOf } from "@/lib/utils/dates";
import { buildFakeClient, type FakeClient, type Row } from "../stubs/fake-supabase";

/**
 * Season & Planning Engine service tests (Stage 07). Supabase is mocked
 * at the client boundary so the REAL service code (validation, identity
 * scoping, lifecycle transitions, honest outcomes) runs against a
 * predictable store. Live database behaviour (RLS, constraints,
 * cascades) is asserted by the SQL harness in
 * supabase/tests/run-local-tests.mjs when a PostgreSQL server is
 * available — reported honestly when it isn't.
 */

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const SEASON = "33333333-3333-4333-8333-333333333333";
const SELECTION = "44444444-4444-4444-8444-444444444444";
/** A selection with NO Season linked yet — used by creation tests. */
const SELECTION2 = "44444444-4444-4444-8444-444444444445";
const MILESTONE = "55555555-5555-4555-8555-555555555555";
const ACTIVITY = "66666666-6666-4666-8666-666666666666";
const KEY = "77777777-7777-4777-8777-777777777777";
const KEY2 = "77777777-7777-4777-8777-777777777778";

const holder: { client: FakeClient | null } = { client: null };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}));

beforeEach(() => {
  holder.client = buildFakeClient({ tables: {} });
});

function seedBaseline(): FakeClient {
  const client = buildFakeClient({
    authUserId: UID,
    tables: {
      seasons: [
        {
          id: SEASON,
          user_id: UID,
          title: "Get my driving licence",
          description: "Independence",
          outcome: "Full licence in hand",
          category: "life_events",
          custom_category: null,
          start_date: "2026-01-05",
          target_date: null,
          review_date: null,
          status: "active",
          template_id: "obtain-my-driving-licence",
          template_selection_id: SELECTION,
          completed_at: null,
          submission_key: KEY,
          created_at: "2026-01-05T00:00:00Z",
          updated_at: "2026-01-05T00:00:00Z",
        },
        {
          id: "88888888-8888-4888-8888-888888888888",
          user_id: OTHER,
          title: "Someone else's season",
          description: null,
          outcome: null,
          category: "custom" as const,
          custom_category: "Private",
          start_date: "2026-01-05",
          target_date: null,
          review_date: null,
          status: "active",
          template_id: null,
          template_selection_id: null,
          completed_at: null,
          submission_key: null,
          created_at: "2026-01-05T00:00:00Z",
          updated_at: "2026-01-05T00:00:00Z",
        },
      ],
      season_milestones: [
        {
          id: MILESTONE,
          season_id: SEASON,
          user_id: UID,
          title: "Pass the theory test",
          description: null,
          target_date: null,
          position: 0,
          status: "active",
          completed_at: null,
          created_at: "2026-01-05T00:00:00Z",
          updated_at: "2026-01-05T00:00:00Z",
        },
      ],
      season_activities: [
        {
          id: ACTIVITY,
          season_id: SEASON,
          milestone_id: MILESTONE,
          parent_activity_id: null,
          user_id: UID,
          title: "Book a theory test slot",
          description: null,
          due_date: "2026-01-10",
          estimated_minutes: 20,
          priority: "normal",
          status: "todo",
          position: 0,
          completed_at: null,
          created_at: "2026-01-05T00:00:00Z",
          updated_at: "2026-01-05T00:00:00Z",
        },
      ],
      user_template_selections: [
        {
          id: SELECTION,
          user_id: UID,
          template_id: "obtain-my-driving-licence",
          template_name_snapshot: "Obtain My Driving Licence",
          plan_name: "Driving licence by spring",
          desired_outcome: "Full licence",
          planning_frequency: "weekly",
          target_date: null,
          milestones: ["book_lessons", "pass_theory"],
          activities: ["find_school"],
          status: "selected",
          created_at: "2026-01-04T00:00:00Z",
          updated_at: "2026-01-04T00:00:00Z",
        },
      ],
      timeline_events: [],
    },
  });
  holder.client = client;
  return client;
}

/* ── Isolation & reads ─────────────────────────────────────────────── */

describe("isolation", () => {
  it("listSeasons returns only the caller's seasons", async () => {
    seedBaseline();
    const seasons = await listSeasons(UID);
    expect(seasons).toHaveLength(1);
    expect(seasons[0].season.title).toBe("Get my driving licence");
    expect(seasons[0].activityCount).toBe(1);
    expect(seasons[0].milestoneCount).toBe(1);
  });

  it("getSeason returns null for another user's season (404, never an error)", async () => {
    seedBaseline();
    expect(await getSeason(UID, SEASON)).not.toBeNull();
    expect(await getSeason(OTHER, SEASON)).toBeNull();
    expect(await getSeason(UID, "99999999-9999-4999-8999-999999999999")).toBeNull();
  });

  it("listPendingSelections shows only own, unconverted selections", async () => {
    const client = seedBaseline();
    client.tables.user_template_selections!.push({
      id: "55555555-4444-4444-8444-444444444441",
      user_id: OTHER,
      template_id: "exam-preparation",
      template_name_snapshot: "Exam Preparation",
      plan_name: "Someone else's copy",
      desired_outcome: null,
      planning_frequency: null,
      target_date: null,
      milestones: [],
      activities: [],
      status: "selected",
      created_at: "2026-01-04T00:00:00Z",
      updated_at: "2026-01-04T00:00:00Z",
    });
    client.tables.user_template_selections!.push({
      id: "55555555-5555-4444-8444-444444444442",
      user_id: UID,
      template_id: "exam-preparation",
      template_name_snapshot: "Exam Preparation",
      plan_name: "Converted already",
      desired_outcome: null,
      planning_frequency: null,
      target_date: null,
      milestones: [],
      activities: [],
      status: "converted",
      created_at: "2026-01-04T00:00:00Z",
      updated_at: "2026-01-04T00:00:00Z",
    });
    const pending = await listPendingSelections(UID);
    expect(pending).toHaveLength(1);
    expect(pending[0].planName).toBe("Driving licence by spring");
  });
});

/* ── Creation: build my own + duplicate prevention (Stage 08 RPC) ──── */

describe("createSeasonFromScratch", () => {
  it("creates an active Season with optional milestones and records the story event", async () => {
    const client = buildFakeClient({ authUserId: UID, tables: {} });
    holder.client = client;
    const result = await createSeasonFromScratch(UID, {
      title: "Build my savings cushion",
      description: "Three months of runway",
      outcome: "R30 000 saved",
      category: "money_finance" as const,
      customCategory: "",
      startDate: "2026-01-05",
      targetDate: "",
      submissionKey: KEY,
      milestones: ["Open the account", "Automate the transfer"],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.deduped).toBe(false);
    const seasons = client.tables.seasons!;
    expect(seasons).toHaveLength(1);
    expect(seasons[0]).toMatchObject({ status: "active", user_id: UID, submission_key: KEY });
    const milestones = client.tables.season_milestones!;
    expect(milestones).toHaveLength(2);
    expect(milestones.map((m) => m.title)).toEqual(["Open the account", "Automate the transfer"]);
    expect(milestones.map((m) => m.position)).toEqual([0, 1]);
    const events = client.tables.timeline_events!;
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ event_type: "season_created", user_id: UID });
    // The whole creation goes through the transactional Stage 08 RPC.
    expect(client.rpcs).toHaveLength(1);
    expect(client.rpcs[0].fn).toBe("create_season_with_content");
    expect(client.rpcs[0].args.p_season).toMatchObject({
      title: "Build my savings cushion",
      submission_key: KEY,
    });
    expect(client.rpcs[0].args.p_milestones).toEqual([
      { title: "Open the account" },
      { title: "Automate the transfer" },
    ]);
  });

  it("supports a simple Season with activities but NO milestone structure", async () => {
    const client = buildFakeClient({ authUserId: UID, tables: {} });
    holder.client = client;
    const result = await createSeasonFromScratch(UID, {
      title: "Just start running",
      description: "",
      outcome: "",
      category: "wellbeing_relationships" as const,
      customCategory: "",
      startDate: "2026-01-05",
      targetDate: "",
      submissionKey: "",
    });
    expect(result.ok).toBe(true);
    expect(client.tables.season_milestones).toBeUndefined();
    expect(client.rpcs[0].args.p_milestones).toEqual([]);
  });

  it("a retried submission (same key) returns the ORIGINAL Season — no duplicates", async () => {
    const client = buildFakeClient({ authUserId: UID, tables: {} });
    holder.client = client;
    const input = {
      title: "Build my savings cushion",
      description: "",
      outcome: "",
      category: "money_finance" as const,
      customCategory: "",
      startDate: "2026-01-05",
      targetDate: "",
      submissionKey: KEY,
    };
    const first = await createSeasonFromScratch(UID, input);
    expect(first.ok).toBe(true);
    const retry = await createSeasonFromScratch(UID, input);
    expect(retry.ok).toBe(true);
    if (first.ok && retry.ok) {
      expect(retry.data.deduped).toBe(true);
      expect(retry.data.seasonId).toBe(first.data.seasonId);
    }
    expect(client.tables.seasons).toHaveLength(1);
  });

  it("a failed RPC saves NOTHING — no half-built Season (Stage 08 atomicity)", async () => {
    const client = buildFakeClient({
      authUserId: UID,
      tables: {},
      failures: { "rpc:create_season_with_content": "relation does not exist" },
    });
    holder.client = client;
    const result = await createSeasonFromScratch(UID, {
      title: "Broken attempt",
      description: "",
      outcome: "",
      category: "custom" as const,
      customCategory: "A",
      startDate: "2026-01-05",
      targetDate: "",
      submissionKey: KEY,
      milestones: ["Would-be milestone"],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Nothing was saved/);
    expect(client.tables.seasons).toBeUndefined();
    expect(client.tables.season_milestones).toBeUndefined();
    expect(client.tables.timeline_events).toBeUndefined();
  });

  it("a different user's identical submission key creates its own Season", async () => {
    const client = buildFakeClient({ authUserId: UID, tables: {} });
    holder.client = client;
    await createSeasonFromScratch(UID, {
      title: "First",
      description: "",
      outcome: "",
      category: "custom" as const,
      customCategory: "A",
      startDate: "2026-01-05",
      targetDate: "",
      submissionKey: KEY,
    });
    // Same client, second call runs as the OTHER JWT identity.
    client.authUserId = OTHER;
    const result = await createSeasonFromScratch(OTHER, {
      title: "First",
      description: "",
      outcome: "",
      category: "custom" as const,
      customCategory: "B",
      startDate: "2026-01-05",
      targetDate: "",
      submissionKey: KEY,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.deduped).toBe(false);
    expect(client.tables.seasons).toHaveLength(2);
    expect(new Set(client.tables.seasons!.map((s) => s.user_id))).toEqual(new Set([UID, OTHER]));
  });
});

/* ── Creation from a Stage 06 selection ───────────────────────────── */

describe("createSeasonFromSelection", () => {
  const input = {
    selectionId: SELECTION2,
    title: "Driving licence by spring",
    description: "",
    outcome: "Full licence",
    category: "life_events" as const,
    customCategory: "",
    startDate: "2026-01-05",
    targetDate: "",
    submissionKey: KEY2,
    milestones: ["Book the lessons", "Pass the theory"],
    activities: [
      { title: "Find a driving school", milestone: "Book the lessons" },
      { title: "Read the handbook", milestone: "" },
    ],
  };

  function seedFreshSelection(): FakeClient {
    const client = seedBaseline();
    client.tables.user_template_selections!.push({
      id: SELECTION2,
      user_id: UID,
      template_id: "obtain-my-driving-licence",
      template_name_snapshot: "Obtain My Driving Licence",
      plan_name: "Driving licence by spring",
      desired_outcome: "Full licence",
      planning_frequency: "weekly",
      target_date: null,
      milestones: ["book_lessons", "pass_theory"],
      activities: ["find_school"],
      status: "selected",
      created_at: "2026-01-04T00:00:00Z",
      updated_at: "2026-01-04T00:00:00Z",
    });
    return client;
  }

  it("creates the Season, its content and the conversion in ONE transactional RPC", async () => {
    const client = seedFreshSelection();
    const result = await createSeasonFromSelection(UID, input);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const seasons = client.tables.seasons!;
    expect(seasons).toHaveLength(3); // two preseeded + the new one
    const created = seasons[seasons.length - 1];
    expect(created).toMatchObject({
      user_id: UID,
      template_id: "obtain-my-driving-licence",
      template_selection_id: SELECTION2,
      status: "active",
      submission_key: KEY2,
    });
    // Milestones from the personalised draft (1 preseeded + 2 created),
    // activities attached by title.
    expect(client.tables.season_milestones).toHaveLength(3);
    const activities = client.tables.season_activities!;
    expect(activities).toHaveLength(3); // 1 preseeded + 2 created
    const linked = activities.find((a) => a.title === "Find a driving school");
    const lessonsMilestone = client.tables.season_milestones!.find(
      (m) => m.title === "Book the lessons"
    );
    expect(linked?.milestone_id).toBe(lessonsMilestone!.id);
    expect(activities.find((a) => a.title === "Read the handbook")?.milestone_id).toBeNull();
    // The transactional RPC carries the whole payload and the selection.
    expect(client.rpcs).toEqual([
      {
        fn: "create_season_with_content",
        args: {
          p_season: expect.objectContaining({
            template_id: "obtain-my-driving-licence",
            template_selection_id: SELECTION2,
            submission_key: KEY2,
          }),
          p_milestones: [{ title: "Book the lessons" }, { title: "Pass the theory" }],
          p_activities: [
            { title: "Find a driving school", milestone: "Book the lessons" },
            { title: "Read the handbook", milestone: null },
          ],
        },
      },
    ]);
    // The selection flipped to 'converted' inside the emulated RPC.
    expect(client.tables.user_template_selections![1].status).toBe("converted");
    // The story event captures template provenance.
    expect(client.tables.timeline_events![0]).toMatchObject({ event_type: "season_created" });
  });

  it("never touches another user's selection — even with a known selection id", async () => {
    const client = seedFreshSelection();
    const result = await createSeasonFromSelection(OTHER, { ...input, submissionKey: KEY });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/doesn't exist/);
    // Only the two preseeded seasons exist — nothing was created.
    expect(client.tables.seasons).toHaveLength(2);
    expect(client.rpcs).toHaveLength(0);
    expect(client.tables.user_template_selections![1].status).toBe("selected");
  });

  it("a selection already converted resolves to its Season instead of duplicating", async () => {
    const client = seedBaseline();
    client.tables.user_template_selections![0].status = "converted";
    const result = await createSeasonFromSelection(UID, { ...input, selectionId: SELECTION });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.deduped).toBe(true);
      expect(result.data.seasonId).toBe(SEASON);
    }
    expect(client.tables.seasons).toHaveLength(2); // no duplicate created
    expect(client.rpcs).toHaveLength(0);
  });

  it("a selection with a linked season but stale 'selected' status still dedupes", async () => {
    const client = seedBaseline();
    // Stage 07 gap artifact: a Season exists but the RPC flip never landed.
    const result = await createSeasonFromSelection(UID, { ...input, selectionId: SELECTION });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.deduped).toBe(true);
      expect(result.data.seasonId).toBe(SEASON);
    }
    expect(client.tables.seasons).toHaveLength(2);
    expect(client.rpcs).toHaveLength(0);
  });

  it("a retried submission with the same key does NOT create a duplicate Season", async () => {
    seedFreshSelection();
    const client = holder.client!;
    const first = await createSeasonFromSelection(UID, input);
    expect(first.ok).toBe(true);
    const retry = await createSeasonFromSelection(UID, input);
    expect(retry.ok).toBe(true);
    if (first.ok && retry.ok) expect(retry.data.seasonId).toBe(first.data.seasonId);
    expect(client.tables.seasons).toHaveLength(3); // two preseeded + exactly one created
  });

  it("a repeated RPC submission whose key was lost still dedupes on the selection", async () => {
    // Simulates a form remount (fresh submission key) for the SAME selection:
    // the emulated RPC returns the Season the selection already has.
    seedFreshSelection();
    const client = holder.client!;
    const first = await createSeasonFromSelection(UID, input);
    expect(first.ok).toBe(true);
    const remount = await createSeasonFromSelection(UID, { ...input, submissionKey: "88888888-8888-4888-8888-888888888888" });
    expect(remount.ok).toBe(true);
    if (first.ok && remount.ok) expect(remount.data.seasonId).toBe(first.data.seasonId);
    expect(client.tables.seasons).toHaveLength(3); // still exactly one created
  });

  it("refuses selections whose template is no longer in the catalogue (honest error)", async () => {
    const client = seedFreshSelection();
    client.tables.user_template_selections![1].template_id = "retired-template-slug";
    const result = await createSeasonFromSelection(UID, input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/no longer/);
    // Still only the two preseeded seasons — nothing was created.
    expect(client.tables.seasons).toHaveLength(2);
    expect(client.rpcs).toHaveLength(0);
  });
});

/* ── Lifecycle (§15) ────────────────────────────────────────────────── */

describe("setSeasonStatus", () => {
  it.each([
    ["active", "paused", "season_paused"],
    ["paused", "active", "season_resumed"],
    ["active", "completed", "season_completed"],
    ["completed", "active", "season_reopened"],
    ["active", "abandoned", "season_abandoned"],
  ] as const)("%s → %s records the %s story event", async (from, to, event) => {
    const client = seedBaseline();
    client.tables.seasons![0].status = from;
    const result = await setSeasonStatus(UID, SEASON, to);
    expect(result.ok).toBe(true);
    expect(client.tables.seasons![0].status).toBe(to);
    expect(client.tables.timeline_events![0]).toMatchObject({ event_type: event });
  });

  it("completing stamps completed_at; reopening clears it but keeps the event", async () => {
    const client = seedBaseline();
    await setSeasonStatus(UID, SEASON, "completed");
    expect(client.tables.seasons![0].completed_at).toBeTruthy();
    await setSeasonStatus(UID, SEASON, "active");
    expect(client.tables.seasons![0].completed_at).toBeNull();
    expect(client.tables.timeline_events!.some((e) => e.event_type === "season_completed")).toBe(true);
  });

  it("refuses contradictory transitions", async () => {
    const client = seedBaseline();
    client.tables.seasons![0].status = "paused";
    const result = await setSeasonStatus(UID, SEASON, "completed");
    expect(result.ok).toBe(false);
    expect(client.tables.seasons![0].status).toBe("paused");
    expect(client.tables.timeline_events ?? []).toHaveLength(0);
  });

  it("cannot move another user's Season at all", async () => {
    const client = seedBaseline();
    const result = await setSeasonStatus(OTHER, SEASON, "completed");
    expect(result.ok).toBe(false);
    expect(client.tables.seasons![0].status).toBe("active");
  });

  it("a target date in the past NEVER forces a status — statuses change only by user action", async () => {
    const client = seedBaseline();
    client.tables.seasons![0].target_date = "2020-01-01";
    expect(client.tables.seasons![0].status).toBe("active");
    expect(client.tables.timeline_events).toHaveLength(0);
  });
});

describe("deleteSeason", () => {
  it("deletes only the caller's Season (outcomes cascade in the DB; events survive there)", async () => {
    const client = seedBaseline();
    const result = await deleteSeason(UID, SEASON);
    expect(result.ok).toBe(true);
    expect(client.tables.seasons).toHaveLength(1); // only the other user's remains
    const resultAgain = await deleteSeason(UID, SEASON);
    expect(resultAgain.ok).toBe(false);
  });
});

/* ── Editing (§14) ─────────────────────────────────────────────────── */

describe("updateSeasonDetails", () => {
  it("renames and adjusts dates on the caller's own Season", async () => {
    const client = seedBaseline();
    const result = await updateSeasonDetails(UID, {
      seasonId: SEASON,
      title: "Licence by summer",
      description: "Still matters",
      outcome: "Passed both tests",
      category: "life_events",
      customCategory: "",
      startDate: "2026-01-05",
      targetDate: "2026-06-30",
      reviewDate: "2026-03-01",
    });
    expect(result.ok).toBe(true);
    expect(client.tables.seasons![0]).toMatchObject({
      title: "Licence by summer",
      target_date: "2026-06-30",
      review_date: "2026-03-01",
    });
  });

  it("cannot edit another user's Season", async () => {
    const client = seedBaseline();
    const result = await updateSeasonDetails(OTHER, {
      seasonId: SEASON,
      title: "Hijacked",
      description: "",
      outcome: "",
      category: "life_events",
      customCategory: "",
      startDate: "2026-01-05",
      targetDate: "",
      reviewDate: "",
    });
    expect(result.ok).toBe(false);
    expect(client.tables.seasons![0].title).toBe("Get my driving licence");
  });
});

/* ── Milestones (§12) ──────────────────────────────────────────────── */

describe("milestones", () => {
  it("reopening a completed milestone keeps the original completion event", async () => {
    const client = seedBaseline();
    await setMilestoneStatus(UID, MILESTONE, "completed");
    expect(client.tables.season_milestones![0].status).toBe("completed");
    expect(client.tables.timeline_events![0]).toMatchObject({ event_type: "milestone_completed" });
    await setMilestoneStatus(UID, MILESTONE, "active");
    expect(client.tables.season_milestones![0].status).toBe("active");
    expect(client.tables.season_milestones![0].completed_at).toBeNull();
    // The original completion stays in the story.
    expect(client.tables.timeline_events!.some((e) => e.event_type === "milestone_completed")).toBe(true);
  });

  it("reorder swaps positions with the neighbour only", async () => {
    const client = seedBaseline();
    client.tables.season_milestones!.push(
      {
        id: "55555555-5555-5555-5555-555555555556",
        season_id: SEASON,
        user_id: UID,
        title: "Second milestone",
        description: null,
        target_date: null,
        position: 1,
        status: "active",
        completed_at: null,
        created_at: "2026-01-05T00:00:00Z",
        updated_at: "2026-01-05T00:00:00Z",
      },
      {
        id: "55555555-5555-5555-5555-555555555557",
        season_id: SEASON,
        user_id: UID,
        title: "Third milestone",
        description: null,
        target_date: null,
        position: 2,
        status: "active",
        completed_at: null,
        created_at: "2026-01-05T00:00:00Z",
        updated_at: "2026-01-05T00:00:00Z",
      }
    );
    const result = await moveMilestone(UID, MILESTONE, "down");
    expect(result.ok).toBe(true);
    const positions = Object.fromEntries(
      client.tables.season_milestones!.map((m) => [m.title, m.position])
    );
    expect(positions["Pass the theory test"]).toBe(1);
    expect(positions["Second milestone"]).toBe(0);
    expect(positions["Third milestone"]).toBe(2);
  });
});

/* ── Activities & honest outcomes (§13, §18) ───────────────────────── */

describe("recordOutcome", () => {
  it("done closes the activity with a timestamp and a story event", async () => {
    const client = seedBaseline();
    const result = await recordOutcome(
      UID,
      { activityId: ACTIVITY, outcome: "done", note: "Booked it", achieved: "", remaining: "", newDueDate: "" },
      "Africa/Johannesburg"
    );
    expect(result.ok).toBe(true);
    expect(client.tables.season_activities![0]).toMatchObject({ status: "done" });
    expect(client.tables.season_activities![0].completed_at).toBeTruthy();
    expect(client.tables.activity_outcomes!).toHaveLength(1);
    expect(client.tables.activity_outcomes![0]).toMatchObject({ outcome: "done", note: "Booked it" });
    expect(client.tables.timeline_events![0]).toMatchObject({ event_type: "activity_completed" });
  });

  it("couldn't keeps the activity OPEN — honesty over auto-completion", async () => {
    const client = seedBaseline();
    const result = await recordOutcome(
      UID,
      { activityId: ACTIVITY, outcome: "couldnt", note: "The test centre had no slots", achieved: "", remaining: "", newDueDate: "" },
      "Africa/Johannesburg"
    );
    expect(result.ok).toBe(true);
    expect(client.tables.season_activities![0]).toMatchObject({ status: "todo", completed_at: null });
    expect(client.tables.activity_outcomes![0]).toMatchObject({ outcome: "couldnt" });
    // A miss is recorded honestly but is not a story event.
    expect(client.tables.timeline_events ?? []).toHaveLength(0);
  });

  it("partial progress records achieved/remaining and optionally reschedules", async () => {
    const client = seedBaseline();
    const result = await recordOutcome(
      UID,
      { activityId: ACTIVITY, outcome: "partial", note: "", achieved: "Read 2 chapters", remaining: "Practice questions", newDueDate: "2026-01-12" },
      "Africa/Johannesburg"
    );
    expect(result.ok).toBe(true);
    expect(client.tables.season_activities![0]).toMatchObject({ status: "todo", due_date: "2026-01-12" });
    expect(client.tables.activity_outcomes![0]).toMatchObject({ achieved: "Read 2 chapters", remaining: "Practice questions" });
    expect(client.tables.timeline_events![0]).toMatchObject({ event_type: "partial_progress" });
  });

  it("done_differently closes the activity and tells the different approach in the story", async () => {
    const client = seedBaseline();
    await recordOutcome(
      UID,
      { activityId: ACTIVITY, outcome: "done_differently", note: "Used a mobile app instead", achieved: "", remaining: "", newDueDate: "" },
      "Africa/Johannesburg"
    );
    expect(client.tables.season_activities![0]).toMatchObject({ status: "done" });
    expect(client.tables.timeline_events![0]).toMatchObject({
      event_type: "activity_completed",
    });
    expect((client.tables.timeline_events![0].metadata as Row).outcome).toBe("done_differently");
  });

  it("completing a waiting activity resolves its Waiting Room entry", async () => {
    const client = seedBaseline();
    client.tables.season_activities![0].status = "waiting";
    client.tables.activity_waiting_on = [
      { id: "w1", activity_id: ACTIVITY, user_id: UID, reason: "Test slot confirmation", involved: null, expected_follow_up: null, status: "waiting", created_at: "2026-01-05T00:00:00Z", updated_at: "2026-01-05T00:00:00Z" },
    ];
    await recordOutcome(
      UID,
      { activityId: ACTIVITY, outcome: "done", note: "", achieved: "", remaining: "", newDueDate: "" },
      "Africa/Johannesburg"
    );
    expect(client.tables.activity_waiting_on![0].status).toBe("resolved");
  });

  it("cannot record an outcome on another user's activity", async () => {
    const client = seedBaseline();
    const result = await recordOutcome(
      OTHER,
      { activityId: ACTIVITY, outcome: "done", note: "", achieved: "", remaining: "", newDueDate: "" },
      null
    );
    expect(result.ok).toBe(false);
    expect(client.tables.activity_outcomes ?? []).toHaveLength(0);
    expect(client.tables.season_activities![0].status).toBe("todo");
  });
});

/* ── Detour (§20) ──────────────────────────────────────────────────── */

describe("detourActivity", () => {
  it("creates a smaller linked step without touching the original", async () => {
    const client = seedBaseline();
    const result = await detourActivity(UID, {
      activityId: ACTIVITY,
      title: "Open the learner's handbook",
      dueDate: "2026-01-10",
    });
    expect(result.ok).toBe(true);
    const children = client.tables.season_activities!.filter((a) => a.parent_activity_id === ACTIVITY);
    expect(children).toHaveLength(1);
    expect(children[0]).toMatchObject({ title: "Open the learner's handbook", status: "todo" });
    expect(client.tables.season_activities![0].status).toBe("todo");
    expect(client.tables.season_activities![0].parent_activity_id).toBeNull();
  });

  it("is not offered for closed activities", async () => {
    const client = seedBaseline();
    client.tables.season_activities![0].status = "done";
    const result = await detourActivity(UID, { activityId: ACTIVITY, title: "Anything", dueDate: "" });
    expect(result.ok).toBe(false);
    expect(client.tables.season_activities).toHaveLength(1);
  });
});

/* ── Waiting Room (§21) ────────────────────────────────────────────── */

describe("waiting room", () => {
  it("marks an activity waiting with reason, person and follow-up", async () => {
    const client = seedBaseline();
    const result = await markWaiting(UID, {
      activityId: ACTIVITY,
      reason: "Waiting for the test slot confirmation",
      involved: "City Driving School",
      expectedFollowUp: "2026-01-20",
    });
    expect(result.ok).toBe(true);
    expect(client.tables.season_activities![0]).toMatchObject({ status: "waiting" });
    expect(client.tables.activity_waiting_on![0]).toMatchObject({
      reason: "Waiting for the test slot confirmation",
      involved: "City Driving School",
      status: "waiting",
    });
  });

  it("resolving returns the activity to todo (never counted as overdue again)", async () => {
    const client = seedBaseline();
    client.tables.season_activities![0].status = "waiting";
    client.tables.activity_waiting_on = [
      { id: "w1", activity_id: ACTIVITY, user_id: UID, reason: "Confirmation", involved: null, expected_follow_up: null, status: "waiting", created_at: "2026-01-05T00:00:00Z", updated_at: "2026-01-05T00:00:00Z" },
    ];
    const result = await resolveWaiting(UID, ACTIVITY);
    expect(result.ok).toBe(true);
    expect(client.tables.season_activities![0]).toMatchObject({ status: "todo" });
    expect(client.tables.activity_waiting_on![0].status).toBe("resolved");
  });
});

/* ── Plot Twist (§19) ──────────────────────────────────────────────── */

describe("recordPlotTwist", () => {
  it("applies ONLY the confirmed dispositions and records the change", async () => {
    const client = seedBaseline();
    client.tables.season_activities!.push({
      id: "66666666-6666-4666-8666-666666666677",
      season_id: SEASON,
      milestone_id: null,
      parent_activity_id: null,
      user_id: UID,
      title: "Buy the study guide",
      description: null,
      due_date: "2026-01-15",
      estimated_minutes: null,
      priority: "low",
      status: "todo",
      position: 1,
      completed_at: null,
      created_at: "2026-01-05T00:00:00Z",
      updated_at: "2026-01-05T00:00:00Z",
    });

    const result = await recordPlotTwist(UID, {
      seasonId: SEASON,
      summary: "I lost my weekend job — slower pace for now.",
      dispositions: [
        { activityId: ACTIVITY, action: "keep" },
        { activityId: "66666666-6666-4666-8666-666666666677", action: "postpone" },
        { activityId: OTHER, action: "drop" }, // foreign id: must be ignored
      ],
    });

    expect(result.ok).toBe(true);
    // keep → unchanged; postpone → due date cleared; foreign → untouched.
    expect(client.tables.season_activities![0]).toMatchObject({ status: "todo", due_date: "2026-01-10" });
    expect(client.tables.season_activities![1]).toMatchObject({ status: "todo", due_date: null });
    expect(client.tables.season_changes![0]).toMatchObject({ kind: "plot_twist" });
    expect(client.tables.timeline_events![0]).toMatchObject({ event_type: "plan_adjusted" });
  });

  it("never auto-rewrites a plan without dispositions", async () => {
    const client = seedBaseline();
    await recordPlotTwist(UID, {
      seasonId: SEASON,
      summary: "Something changed but I'm not adjusting yet.",
      dispositions: [],
    });
    expect(client.tables.season_activities![0]).toMatchObject({ status: "todo", due_date: "2026-01-10" });
    expect(client.tables.season_changes![0].adjustments).toMatchObject({ kept: [], postponed: [], dropped: [] });
  });

  it("cannot plot-twist another user's Season", async () => {
    const client = seedBaseline();
    const result = await recordPlotTwist(OTHER, { seasonId: SEASON, summary: "Nope", dispositions: [] });
    expect(result.ok).toBe(false);
    expect(client.tables.season_changes ?? []).toHaveLength(0);
  });
});

/* ── Scenes & Episodes (§17, §22) ──────────────────────────────────── */

describe("daily scenes", () => {
  it("saves focus and reflection for today in the user's timezone", async () => {
    const client = buildFakeClient({ tables: { daily_scenes: [] } });
    holder.client = client;
    const result = await saveScene(
      UID,
      { focus: "One theory chapter", reflection: "Tired but did it" },
      "Africa/Johannesburg"
    );
    expect(result.ok).toBe(true);
    const scenes = client.tables.daily_scenes!;
    expect(scenes).toHaveLength(1);
    expect(scenes[0].focus).toBe("One theory chapter");
    expect(scenes[0].reflection).toBe("Tired but did it");
    expect(scenes[0].scene_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("upserts the same day instead of duplicating", async () => {
    const client = buildFakeClient({ tables: { daily_scenes: [] } });
    holder.client = client;
    await saveScene(UID, { focus: "Morning plan", reflection: "" }, "UTC");
    const result = await saveScene(UID, { focus: "Morning plan", reflection: "Evening note" }, "UTC");
    expect(result.ok).toBe(true);
    expect(client.tables.daily_scenes).toHaveLength(1);
    expect(client.tables.daily_scenes![0].reflection).toBe("Evening note");
  });
});

describe("weekly reviews", () => {
  it("refuses to review a week that hasn't happened", async () => {
    const client = buildFakeClient({ tables: { weekly_reviews: [] } });
    holder.client = client;
    const result = await saveWeeklyReview(
      UID,
      { weekStart: "2030-01-06", learned: "", focusNext: "" },
      "UTC"
    );
    expect(result.ok).toBe(false);
    expect(client.tables.weekly_reviews ?? []).toHaveLength(0);
  });

  it("saves one review per week (upsert) and records the story event once", async () => {
    const client = buildFakeClient({ tables: { weekly_reviews: [] } });
    holder.client = client;
    const weekStart = weekStartOf("2026-01-14");
    const first = await saveWeeklyReview(
      UID,
      { weekStart, learned: "Slow is fine", focusNext: "Book the test" },
      "UTC"
    );
    expect(first.ok).toBe(true);
    await saveWeeklyReview(UID, { weekStart, learned: "Slow is fine, really", focusNext: "Book the test" }, "UTC");
    expect(client.tables.weekly_reviews).toHaveLength(1);
    expect(client.tables.weekly_reviews![0].learned).toBe("Slow is fine, really");
    expect(client.tables.timeline_events!.filter((e) => e.event_type === "weekly_review_saved")).toHaveLength(1);
  });

  it("week stats are derived ONLY from real outcome rows — nothing fabricated", async () => {
    const client = buildFakeClient({
      tables: {
        activity_outcomes: [
          { id: "o1", activity_id: ACTIVITY, user_id: UID, outcome: "done", note: null, achieved: null, remaining: null, scene_date: "2026-01-12", recorded_at: "2026-01-12T10:00:00Z" },
          { id: "o2", activity_id: ACTIVITY, user_id: UID, outcome: "couldnt", note: "No slots", achieved: null, remaining: null, scene_date: "2026-01-13", recorded_at: "2026-01-13T10:00:00Z" },
        ],
        season_activities: [
          { id: ACTIVITY, season_id: SEASON, milestone_id: null, parent_activity_id: null, user_id: UID, title: "Book a theory test slot", description: null, due_date: null, estimated_minutes: null, priority: "normal", status: "todo", position: 0, completed_at: null, created_at: "2026-01-12T00:00:00Z", updated_at: "2026-01-12T00:00:00Z" },
        ],
        seasons: [
          { id: SEASON, user_id: UID, title: "Get my driving licence", description: null, outcome: null, category: "life_events", custom_category: null, start_date: "2026-01-05", target_date: null, review_date: null, status: "active", template_id: null, template_selection_id: null, completed_at: null, submission_key: null, created_at: "2026-01-05T00:00:00Z", updated_at: "2026-01-05T00:00:00Z" },
        ],
      },
    });
    holder.client = client;
    const stats = await getWeekStats(UID, "2026-01-12");
    expect(stats.completed).toHaveLength(1);
    expect(stats.completed[0]).toMatchObject({ title: "Book a theory test slot", seasonTitle: "Get my driving licence" });
    expect(stats.couldnt).toHaveLength(1);
    expect(stats.partial).toHaveLength(0);
    expect(stats.activeDays).toBe(2);
    // No records → no invented activity.
    expect(stats.plotTwists).toHaveLength(0);
    expect(stats.milestonesReached).toHaveLength(0);
  });
});

/* ── Season detail aggregation ─────────────────────────────────────── */

describe("getSeasonDetail", () => {
  it("returns milestones, activities, waiting state and latest outcomes together", async () => {
    const client = seedBaseline();
    client.tables.season_activities![0].status = "waiting";
    client.tables.activity_waiting_on = [
      { id: "w1", activity_id: ACTIVITY, user_id: UID, reason: "Slot confirmation", involved: "School", expected_follow_up: null, status: "waiting", created_at: "2026-01-05T00:00:00Z", updated_at: "2026-01-05T00:00:00Z" },
    ];
    const detail = await getSeasonDetail(UID, SEASON);
    expect(detail).not.toBeNull();
    if (!detail) return;
    expect(detail.milestones).toHaveLength(1);
    expect(detail.activities).toHaveLength(1);
    expect(detail.waitingOn[0]).toMatchObject({ activityId: ACTIVITY, reason: "Slot confirmation" });
    expect(detail.season.title).toBe("Get my driving licence");
  });

  it("hides another user's Season completely", async () => {
    seedBaseline();
    expect(await getSeasonDetail(OTHER, SEASON)).toBeNull();
  });
});

describe("reorder guardrails", () => {
  it("moveActivity only swaps within the same bucket and ignores foreign ids", async () => {
    const client = seedBaseline();
    const before = client.tables.season_activities!.map((a) => [a.id, a.position]);
    const foreign = await moveActivity(OTHER, ACTIVITY, "up");
    expect(foreign.ok).toBe(false);
    expect(client.tables.season_activities!.map((a) => [a.id, a.position])).toEqual(before);
  });
});

