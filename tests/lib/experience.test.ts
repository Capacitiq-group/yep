import { describe, expect, it } from "vitest";

import {
  dateStyleLabels,
  densityLabels,
  formatUserDate,
  isDateStyle,
  isDensity,
  landingLabels,
  resolveLandingPath,
} from "@/features/settings/experience";

/**
 * Experience preference helpers (Workstream 3) — pure functions shared
 * by the /app redirect, Myself pages and the Template Library. Every
 * preference value maps to a real effect; these tests lock the effects.
 */
describe("resolveLandingPath", () => {
  it("maps each destination to its canonical route", () => {
    expect(resolveLandingPath("now")).toBe("/app/now");
    expect(resolveLandingPath("seasons")).toBe("/app/seasons");
    expect(resolveLandingPath("templates")).toBe("/app/templates");
  });

  it("falls back to Now Playing for unknown, stale or missing values", () => {
    expect(resolveLandingPath(null)).toBe("/app/now");
    expect(resolveLandingPath(undefined)).toBe("/app/now");
    expect(resolveLandingPath("admin")).toBe("/app/now");
    expect(resolveLandingPath("/app/seasons/../../etc")).toBe("/app/now");
    expect(resolveLandingPath(42 as unknown as string)).toBe("/app/now");
  });
});

describe("formatUserDate", () => {
  it("renders each style from an ISO date", () => {
    expect(formatUserDate("2026-03-12", "day_month_year")).toBe("12 March 2026");
    expect(formatUserDate("2026-03-12", "month_day_year")).toBe("March 12, 2026");
    expect(formatUserDate("2026-03-12", "iso")).toBe("2026-03-12");
  });

  it("renders date-only strings in UTC — no day shifts", () => {
    // A UTC-midnight parse must not drift a day even for late-night zones.
    expect(formatUserDate("2026-01-01", "day_month_year")).toBe("1 January 2026");
    expect(formatUserDate("2026-12-31", "iso")).toBe("2026-12-31");
  });

  it("accepts full ISO timestamps", () => {
    expect(formatUserDate("2026-03-12T14:30:00.000Z", "iso")).toBe("2026-03-12");
  });

  it("falls back to day_month_year for unknown styles", () => {
    expect(formatUserDate("2026-03-12", "quantum")).toBe("12 March 2026");
    expect(formatUserDate("2026-03-12", null)).toBe("12 March 2026");
  });

  it("returns null for missing or invalid input — callers render placeholders", () => {
    expect(formatUserDate(null, "iso")).toBeNull();
    expect(formatUserDate(undefined, "iso")).toBeNull();
    expect(formatUserDate("", "iso")).toBeNull();
    expect(formatUserDate("not-a-date", "iso")).toBeNull();
  });
});

describe("closed value sets and labels", () => {
  it("guards date styles", () => {
    expect(isDateStyle("iso")).toBe(true);
    expect(isDateStyle("week_number")).toBe(false);
  });

  it("guards densities", () => {
    expect(isDensity("compact")).toBe(true);
    expect(isDensity("cosy")).toBe(false);
  });

  it("keeps labels in step with values", () => {
    for (const style of ["day_month_year", "month_day_year", "iso"] as const) {
      expect(typeof dateStyleLabels[style]).toBe("string");
    }
    for (const landing of ["now", "seasons", "templates"] as const) {
      expect(typeof landingLabels[landing]).toBe("string");
    }
    for (const density of ["spacious", "compact"] as const) {
      expect(typeof densityLabels[density]).toBe("string");
    }
  });
});
