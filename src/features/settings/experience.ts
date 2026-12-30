/**
 * Experience preferences — pure helpers shared by server pages, client
 * forms and tests. Every preference value here maps to a real, working
 * effect in the product:
 *
 *   - `resolveLandingPath`   → the legacy /app redirect honours the
 *                              user's default landing destination.
 *   - `formatUserDate`       → dates render in the user's chosen
 *                              presentation style.
 *   - density                → applied to <html data-density> and styled
 *                              by the shared spacing rules in
 *                              globals.css (see lib/theme.ts for the
 *                              client application).
 *
 * The label maps drive the Myself forms so values and wording can
 * never drift apart.
 */

export type LandingValue = "now" | "seasons" | "templates";

export const landingValues: LandingValue[] = ["now", "seasons", "templates"];

export const landingLabels: Record<LandingValue, string> = {
  now: "Now Playing — what's next today",
  seasons: "My Seasons — the journeys in motion",
  templates: "Template Library — find the next thing",
};

const landingPaths: Record<LandingValue, string> = {
  now: "/app/now",
  seasons: "/app/seasons",
  templates: "/app/templates",
};

/**
 * Resolve the stored landing preference to a safe internal path.
 * Unknown/absent values fall back to Now Playing — the post-
 * authentication landing page — so a stale or corrupt preference can
 * never route a user somewhere unexpected.
 */
export function resolveLandingPath(value: string | null | undefined): string {
  if (value === "seasons" || value === "templates" || value === "now") {
    return landingPaths[value];
  }
  return landingPaths.now;
}

/* ── Date presentation ──────────────────────────────────────────────── */

export type DateStyle = "day_month_year" | "month_day_year" | "iso";

export const dateStyleValues: DateStyle[] = [
  "day_month_year",
  "month_day_year",
  "iso",
];

export const dateStyleLabels: Record<DateStyle, string> = {
  day_month_year: "12 March 2026",
  month_day_year: "March 12, 2026",
  iso: "2026-03-12",
};

export function isDateStyle(value: unknown): value is DateStyle {
  return (
    typeof value === "string" &&
    (dateStyleValues as string[]).includes(value)
  );
}

const monthDayYearFormatter = new Intl.DateTimeFormat("en", {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
  day: "numeric",
});

/**
 * Format a date in the user's preferred presentation. Input is an
 * ISO date (YYYY-MM-DD) or a full ISO timestamp; date-only strings are
 * parsed as UTC so a stored date never shifts a day on display.
 * Returns null when the input is missing or invalid — callers render
 * their own honest placeholder.
 */
export function formatUserDate(
  value: string | null | undefined,
  style: string | null | undefined
): string | null {
  if (!value) return null;

  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00Z`)
    : new Date(value);
  if (Number.isNaN(dateOnly.getTime())) return null;

  const resolved: DateStyle = isDateStyle(style) ? style : "day_month_year";

  switch (resolved) {
    case "iso":
      return dateOnly.toISOString().slice(0, 10);
    case "month_day_year":
      return monthDayYearFormatter.format(dateOnly);
    case "day_month_year":
    default: {
      const iso = dateOnly.toISOString().slice(0, 10);
      const [year, , day] = iso.split("-");
      const monthName = monthDayYearFormatter
        .formatToParts(dateOnly)
        .find((part) => part.type === "month")?.value;
      return `${Number(day)} ${monthName} ${year}`;
    }
  }
}

/* ── Density ────────────────────────────────────────────────────────── */

export type Density = "spacious" | "compact";

export const densityValues: Density[] = ["spacious", "compact"];

export const densityLabels: Record<Density, string> = {
  spacious: "Spacious — room to breathe",
  compact: "Compact — more on screen",
};

export function isDensity(value: unknown): value is Density {
  return (
    typeof value === "string" &&
    (densityValues as string[]).includes(value)
  );
}
