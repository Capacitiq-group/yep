import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteOwnAccount } from "@/server/auth/account-service";
import { buildMyDataExport } from "@/server/my/export";
import { buildFakeClient, type FakeClient } from "../stubs/fake-supabase";

/**
 * Account management & data export tests (Workstream 3).
 *
 * The admin (service-role) boundary is mocked: deletion is allowed to
 * be attempted only with the exact confirmation phrase and a configured
 * backend, and every refusal is honest. The export builder is tested
 * for shape and ownership (only the caller's rows, no invented data).
 */

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

const { adminDeleteMock, adminState } = vi.hoisted(() => ({
  adminDeleteMock: vi.fn(),
  adminState: { configured: true },
}));

vi.mock("@/lib/supabase/admin", () => ({
  isSupabaseAdminConfigured: () => adminState.configured,
  createAdminClient: () => ({ auth: { admin: { deleteUser: adminDeleteMock } } }),
}));

const holder: { client: FakeClient | null } = { client: null };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}));

beforeEach(() => {
  adminDeleteMock.mockReset();
  adminDeleteMock.mockResolvedValue({ data: null, error: null });
  adminState.configured = true;
  holder.client = buildFakeClient({
    tables: {
      user_profiles: [
        {
          id: UID,
          display_name: "Alex",
          username: "alex_m",
          bio: "Runner, guitarist.",
          avatar_url: null,
          timezone: "Africa/Johannesburg",
          country: "ZA",
          preferred_language: "en",
          account_status: "active",
          onboarding_completed: true,
          created_at: "2026-01-15T09:00:00.000Z",
          updated_at: "2026-01-15T09:00:00.000Z",
        },
      ],
      user_preferences: [
        {
          user_id: UID,
          theme: "dark",
          scheduling_style: null,
          reminder_settings: { enabled: true },
          weekly_review_day: 1,
          reduced_motion: false,
          accessibility_preferences: {},
          density: "compact",
          motivational_messages: true,
          informational_prompts: true,
          default_landing: "seasons",
          date_style: "day_month_year",
          created_at: "2026-01-15T09:00:00.000Z",
          updated_at: "2026-01-15T09:00:00.000Z",
        },
      ],
    },
  });
});

describe("deleteOwnAccount", () => {
  it("requires the exact confirmation phrase before anything happens", async () => {
    // Near-misses fail: case and surrounding whitespace are tolerated
    // (the same normalisation the confirm form applies), but a different
    // phrase, extra words, doubled spaces or an empty field never are.
    for (const wrong of ["", "delete", "delete my account now", "delete  my account", "DELETE MY ACCOUNT!"]) {
      const result = await deleteOwnAccount(UID, wrong);
      expect(result.ok).toBe(false);
    }
    expect(adminDeleteMock).not.toHaveBeenCalled();
  });

  it("reports honestly when the admin backend is not configured", async () => {
    adminState.configured = false;
    const result = await deleteOwnAccount(UID, "delete my account");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("isn't available");
      expect(result.error).toContain("Nothing was deleted");
    }
    expect(adminDeleteMock).not.toHaveBeenCalled();
  });

  it("deletes the authenticated user via the admin boundary on confirmation", async () => {
    const result = await deleteOwnAccount(UID, "  Delete My Account  ");
    expect(result).toEqual({ ok: true, data: { deleted: true } });
    expect(adminDeleteMock).toHaveBeenCalledTimes(1);
    expect(adminDeleteMock).toHaveBeenCalledWith(UID);
  });

  it("surfaces admin failures honestly without pretending success", async () => {
    adminDeleteMock.mockResolvedValue({
      data: null,
      error: { message: "user not found", code: 404 },
    });

    const result = await deleteOwnAccount(UID, "delete my account");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("couldn't complete");
    }
  });
});

describe("buildMyDataExport", () => {
  it("contains the account's own profile, preferences, favourites, copies and seasons", async () => {
    holder.client!.tables.template_favourites = [
      { user_id: UID, template_id: "exam-preparation", created_at: "2026-12-01T00:00:00.000Z" },
      { user_id: UID, template_id: "monthly-savings-plan", created_at: "2026-12-02T00:00:00.000Z" },
      { user_id: OTHER, template_id: "start-a-business", created_at: "2026-12-03T00:00:00.000Z" },
    ];
    holder.client!.tables.user_template_selections = [
      {
        id: "44444444-4444-4444-8444-444444444444",
        user_id: UID,
        template_id: "monthly-savings-plan",
        template_name_snapshot: "Monthly Savings Plan",
        plan_name: "Emergency fund",
        desired_outcome: null,
        planning_frequency: null,
        target_date: null,
        milestones: ["set_the_target"],
        activities: ["name_the_amount"],
        status: "selected",
        created_at: "2026-12-05T00:00:00.000Z",
        updated_at: "2026-12-05T00:00:00.000Z",
      },
      {
        id: "44444444-4444-4444-8444-444444444445",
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
        created_at: "2026-12-06T00:00:00.000Z",
        updated_at: "2026-12-06T00:00:00.000Z",
      },
    ];

    const data = await buildMyDataExport(UID, "alex@example.com");

    expect(data.format).toBe("yep-personal-data-export");
    expect(data.version).toBe(1);
    expect(data.account).toEqual({ userId: UID, email: "alex@example.com" });
    expect(data.profile).toMatchObject({ id: UID, bio: "Runner, guitarist." });
    expect(data.preferences).toMatchObject({ theme: "dark", density: "compact" });
    // Only THIS user's favourites and copies.
    expect(data.templateFavourites).toEqual([
      "exam-preparation",
      "monthly-savings-plan",
    ]);
    expect(data.personalisedTemplateCopies).toHaveLength(1);
    expect(data.personalisedTemplateCopies[0]).toMatchObject({ planName: "Emergency fund" });
    expect(data.seasons).toEqual([]);
  });

  it("includes season summaries with honest counts", async () => {
    holder.client!.tables.seasons = [
      {
        id: "33333333-3333-4333-8333-333333333333",
        user_id: UID,
        title: "Run my first 10k",
        description: null,
        outcome: "Finish a 10k",
        category: "personal_development",
        custom_category: null,
        start_date: "2026-01-05",
        target_date: null,
        review_date: null,
        status: "active",
        template_id: null,
        template_selection_id: null,
        submission_key: null,
        completed_at: null,
        created_at: "2026-01-05T00:00:00.000Z",
        updated_at: "2026-01-05T00:00:00.000Z",
      },
    ];
    holder.client!.tables.season_milestones = [
      { season_id: "33333333-3333-4333-8333-333333333333", user_id: UID, status: "completed", id: "m1" },
      { season_id: "33333333-3333-4333-8333-333333333333", user_id: UID, status: "active", id: "m2" },
    ];
    // Activity statuses follow the real contract (todo | done | paused |
    // waiting | cancelled) — milestones are the ones that use 'completed'.
    holder.client!.tables.season_activities = [
      { season_id: "33333333-3333-4333-8333-333333333333", user_id: UID, status: "done", id: "a1" },
      { season_id: "33333333-3333-4333-8333-333333333333", user_id: UID, status: "todo", id: "a2" },
      { season_id: "33333333-3333-4333-8333-333333333333", user_id: UID, status: "waiting", id: "a3" },
    ];

    const data = await buildMyDataExport(UID, null);
    expect(data.seasons).toHaveLength(1);
    expect(data.seasons[0]).toMatchObject({
      season: { title: "Run my first 10k" },
      milestoneCount: 2,
      milestonesDone: 1,
      activityCount: 3,
      activitiesDone: 1,
      activitiesOpen: 2,
    });
  });
});
