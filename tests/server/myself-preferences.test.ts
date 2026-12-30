import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  updateExperiencePreferences,
  updateNotificationPreferences,
  updateProfile,
} from "@/server/auth/profile-service";
import { buildFakeClient, type FakeClient } from "../stubs/fake-supabase";

/**
 * Myself preference service tests (Workstream 3). Supabase is mocked at
 * the client boundary so the REAL service code (zod validation, column
 * writes, activity logging) runs against a predictable store. Writes
 * are captured and asserted: experience and notification updates each
 * touch ONLY their own columns, so the two Myself forms can never
 * overwrite each other.
 */

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

const holder: { client: FakeClient | null } = { client: null };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}));

beforeEach(() => {
  holder.client = buildFakeClient({
    tables: {
      user_profiles: [
        {
          id: UID,
          display_name: "Alex",
          username: "alex_m",
          bio: null,
          avatar_url: null,
          timezone: "UTC",
          country: null,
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
          theme: "system",
          scheduling_style: null,
          reminder_settings: { enabled: false },
          weekly_review_day: null,
          reduced_motion: false,
          accessibility_preferences: {},
          density: "spacious",
          motivational_messages: true,
          informational_prompts: true,
          default_landing: "now",
          date_style: "day_month_year",
          created_at: "2026-01-15T09:00:00.000Z",
          updated_at: "2026-01-15T09:00:00.000Z",
        },
      ],
    },
  });
});

describe("updateProfile", () => {
  it("validates and persists the bio normalising empty to null", async () => {
    const saved = await updateProfile(UID, {
      displayName: "Alex Mokoena",
      username: "alex_m",
      bio: "  Training for my first 10k.  ",
      timezone: "UTC",
      country: "ZA",
      preferredLanguage: "en",
    });
    expect(saved).toEqual({ ok: true });

    const writes = holder.client!.writes.filter((w) => w.table === "user_profiles");
    expect(writes.length).toBe(1);
    expect(writes[0].payload).toMatchObject({
      display_name: "Alex Mokoena",
      bio: "Training for my first 10k.",
      country: "ZA",
    });
  });

  it("rejects over-long introductions without writing", async () => {
    const result = await updateProfile(UID, {
      displayName: "Alex",
      username: "",
      bio: "x".repeat(281),
      timezone: "UTC",
      preferredLanguage: "en",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.bio).toBeTruthy();
    }
    expect(
      holder.client!.writes.filter((w) => w.table === "user_profiles").length
    ).toBe(0);
  });

  it("scopes the update to the caller's own row", async () => {
    // The service derives the eq("id", userId) filter from its caller
    // argument — verify a foreign id never matches this user's row.
    const result = await updateProfile(OTHER, {
      displayName: "Mallory",
      username: "",
      bio: "",
      timezone: "UTC",
      preferredLanguage: "en",
    });
    // The write runs (RLS would refuse it in production), but the fake
    // store shows OUR row untouched.
    expect(result.ok).toBe(true);
    const row = holder.client!.tables.user_profiles.find((r) => r.id === UID);
    expect(row?.display_name).toBe("Alex");
  });
});

describe("updateExperiencePreferences", () => {
  const valid = {
    theme: "dark",
    reducedMotion: true,
    density: "compact",
    dateStyle: "iso",
    defaultLanding: "templates",
    motivationalMessages: false,
    informationalPrompts: false,
  };

  it("persists every experience column", async () => {
    const result = await updateExperiencePreferences(UID, valid);
    expect(result).toEqual({ ok: true });

    const row = holder.client!.tables.user_preferences[0];
    expect(row).toMatchObject({
      theme: "dark",
      reduced_motion: true,
      density: "compact",
      date_style: "iso",
      default_landing: "templates",
      motivational_messages: false,
      informational_prompts: false,
    });
  });

  it("leaves the notification columns untouched", async () => {
    holder.client!.tables.user_preferences[0].reminder_settings = { enabled: true };
    holder.client!.tables.user_preferences[0].weekly_review_day = 3;

    await updateExperiencePreferences(UID, valid);

    const row = holder.client!.tables.user_preferences[0];
    expect(row.reminder_settings).toEqual({ enabled: true });
    expect(row.weekly_review_day).toBe(3);
  });

  it("rejects closed-set violations without writing", async () => {
    const result = await updateExperiencePreferences(UID, {
      ...valid,
      density: "cozy",
    });
    expect(result.ok).toBe(false);
    expect(
      holder.client!.writes.filter((w) => w.table === "user_preferences").length
    ).toBe(0);
  });

  it("scopes the write to the caller's preferences row", async () => {
    await updateExperiencePreferences(OTHER, valid);
    // Our row keeps its saved values.
    const row = holder.client!.tables.user_preferences[0];
    expect(row.density).toBe("spacious");
    expect(row.theme).toBe("system");
  });
});

describe("updateNotificationPreferences", () => {
  const valid = {
    remindersEnabled: true,
    schedulingStyle: "Early mornings",
    weeklyReviewDay: 1,
  };

  it("persists reminder settings, style and review day", async () => {
    const result = await updateNotificationPreferences(UID, valid);
    expect(result).toEqual({ ok: true });

    const row = holder.client!.tables.user_preferences[0];
    expect(row).toMatchObject({
      scheduling_style: "Early mornings",
      weekly_review_day: 1,
    });
    expect(row.reminder_settings).toEqual({ enabled: true });
  });

  it("leaves the experience columns untouched", async () => {
    holder.client!.tables.user_preferences[0].theme = "dark";
    holder.client!.tables.user_preferences[0].density = "compact";

    await updateNotificationPreferences(UID, valid);

    const row = holder.client!.tables.user_preferences[0];
    expect(row.theme).toBe("dark");
    expect(row.density).toBe("compact");
  });

  it("clears the review day when the user removes it", async () => {
    const result = await updateNotificationPreferences(UID, {
      remindersEnabled: false,
      schedulingStyle: "",
      weeklyReviewDay: null,
    });
    expect(result).toEqual({ ok: true });
    expect(holder.client!.tables.user_preferences[0].weekly_review_day).toBeNull();
  });

  it("rejects out-of-range review days without writing", async () => {
    const result = await updateNotificationPreferences(UID, {
      ...valid,
      weeklyReviewDay: 9,
    });
    expect(result.ok).toBe(false);
    expect(
      holder.client!.writes.filter((w) => w.table === "user_preferences").length
    ).toBe(0);
  });
});
