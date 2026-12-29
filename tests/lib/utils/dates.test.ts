import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addDays,
  describeDueDate,
  formatSceneHeading,
  formatShortDate,
  todayInTimeZone,
  weekEndOf,
  weekStartOf,
} from "@/lib/utils/dates";

/**
 * Date helpers for the planning engine — the quiet correctness layer
 * behind Scenes, Episodes and honest due-date language.
 */

afterEach(() => {
  vi.useRealTimers();
});

describe("todayInTimeZone", () => {
  it("returns ISO YYYY-MM-DD in the requested timezone", () => {
    const value = todayInTimeZone("Africa/Johannesburg");
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("differs across timezones when the local day differs", () => {
    // 2026-01-15 00:30 UTC is already Jan 15 in Johannesburg but Jan 14
    // in Los Angeles.
    vi.setSystemTime(new Date("2026-01-15T00:30:00Z"));
    const job = todayInTimeZone("Africa/Johannesburg");
    const la = todayInTimeZone("America/Los_Angeles");
    expect(job).toBe("2026-01-15");
    expect(la).toBe("2026-01-14");
  });

  it("falls back to UTC on an invalid timezone (never throws)", () => {
    const value = todayInTimeZone("Not/AZone");
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayInTimeZone(null)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayInTimeZone(undefined)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("weekStartOf / weekEndOf", () => {
  it("a Week (Episode) starts on Monday", () => {
    expect(weekStartOf("2026-01-14")).toBe("2026-01-12"); // Wednesday → Monday
    expect(weekStartOf("2026-01-18")).toBe("2026-01-12"); // Sunday → previous Monday
    expect(weekStartOf("2026-01-12")).toBe("2026-01-12"); // Monday → itself
  });

  it("a week ends on Sunday", () => {
    expect(weekEndOf("2026-01-12")).toBe("2026-01-18");
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries correctly", () => {
    expect(addDays("2026-01-30", 3)).toBe("2026-02-02");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("describeDueDate", () => {
  it("speaks honestly: Today, Tomorrow, slipped, dates", () => {
    expect(describeDueDate("2026-01-15", "2026-01-15")).toEqual({ label: "Today", tone: "today" });
    expect(describeDueDate("2026-01-16", "2026-01-15")).toEqual({ label: "Tomorrow", tone: "soon" });
    const yesterday = describeDueDate("2026-01-14", "2026-01-15");
    expect(yesterday.tone).toBe("overdue");
    const later = describeDueDate("2026-02-01", "2026-01-15");
    expect(later.tone).toBe("later");
  });
});

describe("formatting", () => {
  it("renders human scene headings and compact dates", () => {
    expect(formatSceneHeading("2026-01-12")).toContain("Monday");
    expect(formatShortDate("2026-01-12")).toMatch(/12 Jan/);
  });
});
