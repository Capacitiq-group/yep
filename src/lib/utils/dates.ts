/**
 * Date helpers for the planning engine (Stage 07) — pure, shared by
 * server services and client components alike (no secrets involved).
 *
 * All dates are `YYYY-MM-DD` strings, computed in the USER'S profile
 * timezone so "today" means the user's today, not the server's. All
 * formatting uses the UTC timezone internally because date-only strings
 * are timezone-free — this avoids off-by-one-day display bugs.
 */

function formatIn(zone: string, date: Date): string | null {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return null;
  }
}

/** Today in the user's timezone (falls back to UTC on a bad zone). */
export function todayInTimeZone(timezone: string | null | undefined): string {
  const now = new Date();
  if (timezone) {
    const formatted = formatIn(timezone, now);
    if (formatted) return formatted;
  }
  return formatIn("UTC", now) ?? now.toISOString().slice(0, 10);
}

/** Parse a YYYY-MM-DD string as a UTC date (never shifted by zones). */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

export function addDays(value: string, days: number): string {
  const date = parseDateOnly(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The Monday on-or-before the given date (a Week = an Episode). */
export function weekStartOf(value: string): string {
  const date = parseDateOnly(value);
  const weekday = date.getUTCDay(); // 0 = Sunday … 6 = Saturday
  const backToMonday = weekday === 0 ? 6 : weekday - 1;
  return addDays(value, -backToMonday);
}

export function weekEndOf(weekStart: string): string {
  return addDays(weekStart, 6);
}

function weekdayIndex(value: string): number {
  return parseDateOnly(value).getUTCDay();
}

/** Human day line for a Scene, e.g. "Monday, 12 January 2026". */
export function formatSceneHeading(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parseDateOnly(value));
}

/** Compact friendly date, e.g. "12 Jan" or "12 Jan 2026" (other year). */
export function formatShortDate(value: string, today?: string): string {
  const date = parseDateOnly(value);
  const sameYear = !today || value.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/** Relative, honest day labels used in activity lists. */
export function describeDueDate(
  dueDate: string,
  today: string
): { label: string; tone: "overdue" | "today" | "soon" | "later" } {
  if (dueDate === today) return { label: "Today", tone: "today" };
  const diffDays = Math.round(
    (parseDateOnly(dueDate).getTime() - parseDateOnly(today).getTime()) / 86_400_000
  );
  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    return {
      label: days === 1 ? "Yesterday" : `${formatShortDate(dueDate, today)}`,
      tone: "overdue",
    };
  }
  if (diffDays === 1) return { label: "Tomorrow", tone: "soon" };
  if (diffDays <= 7) return { label: formatShortDate(dueDate, today), tone: "soon" };
  return { label: formatShortDate(dueDate, today), tone: "later" };
}

export { weekdayIndex };
