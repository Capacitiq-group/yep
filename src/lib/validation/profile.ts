/**
 * Shared validation schemas and reference lists for profile &
 * preferences updates (Stage 02 scope: identity, locale, simple
 * preferences). Values are validated against closed lists shipped with
 * the app; the database check constraints are the final backstop.
 */

import { z } from "zod";

import { displayNameSchema, usernameSchema } from "@/lib/validation/auth";

/* ── Reference lists ────────────────────────────────────────────────── */

/** ISO 3166-1 alpha-2 codes shown in the country selector. */
export const countries = [
  { code: "AR", name: "Argentina" },
  { code: "AU", name: "Australia" },
  { code: "AT", name: "Austria" },
  { code: "BD", name: "Bangladesh" },
  { code: "BE", name: "Belgium" },
  { code: "BR", name: "Brazil" },
  { code: "CA", name: "Canada" },
  { code: "CL", name: "Chile" },
  { code: "CN", name: "China" },
  { code: "CO", name: "Colombia" },
  { code: "CZ", name: "Czechia" },
  { code: "DK", name: "Denmark" },
  { code: "EG", name: "Egypt" },
  { code: "ET", name: "Ethiopia" },
  { code: "FI", name: "Finland" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "GH", name: "Ghana" },
  { code: "GR", name: "Greece" },
  { code: "HK", name: "Hong Kong" },
  { code: "HU", name: "Hungary" },
  { code: "IN", name: "India" },
  { code: "ID", name: "Indonesia" },
  { code: "IE", name: "Ireland" },
  { code: "IL", name: "Israel" },
  { code: "IT", name: "Italy" },
  { code: "JP", name: "Japan" },
  { code: "KE", name: "Kenya" },
  { code: "KW", name: "Kuwait" },
  { code: "MY", name: "Malaysia" },
  { code: "MX", name: "Mexico" },
  { code: "MA", name: "Morocco" },
  { code: "MZ", name: "Mozambique" },
  { code: "NA", name: "Namibia" },
  { code: "NL", name: "Netherlands" },
  { code: "NZ", name: "New Zealand" },
  { code: "NG", name: "Nigeria" },
  { code: "NO", name: "Norway" },
  { code: "PK", name: "Pakistan" },
  { code: "PE", name: "Peru" },
  { code: "PH", name: "Philippines" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "QA", name: "Qatar" },
  { code: "RO", name: "Romania" },
  { code: "RW", name: "Rwanda" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "SG", name: "Singapore" },
  { code: "ZA", name: "South Africa" },
  { code: "KR", name: "South Korea" },
  { code: "ES", name: "Spain" },
  { code: "LK", name: "Sri Lanka" },
  { code: "SE", name: "Sweden" },
  { code: "CH", name: "Switzerland" },
  { code: "TZ", name: "Tanzania" },
  { code: "TH", name: "Thailand" },
  { code: "TR", name: "Türkiye" },
  { code: "UG", name: "Uganda" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "VN", name: "Vietnam" },
  { code: "ZM", name: "Zambia" },
  { code: "ZW", name: "Zimbabwe" },
] as const;

export const countryCodes = countries.map((country) => country.code);

/** Languages offered in the language selector (BCP-47 base codes). */
export const languages = [
  { code: "en", name: "English" },
  { code: "af", name: "Afrikaans" },
  { code: "ar", name: "العربية (Arabic)" },
  { code: "bn", name: "বাংলা (Bengali)" },
  { code: "de", name: "Deutsch (German)" },
  { code: "es", name: "Español (Spanish)" },
  { code: "fr", name: "Français (French)" },
  { code: "hi", name: "हिन्दी (Hindi)" },
  { code: "id", name: "Bahasa Indonesia" },
  { code: "it", name: "Italiano (Italian)" },
  { code: "ja", name: "日本語 (Japanese)" },
  { code: "nl", name: "Nederlands (Dutch)" },
  { code: "pl", name: "Polski (Polish)" },
  { code: "pt", name: "Português (Portuguese)" },
  { code: "sw", name: "Kiswahili (Swahili)" },
  { code: "ur", name: "اردو (Urdu)" },
  { code: "zh", name: "中文 (Chinese)" },
  { code: "zu", name: "isiZulu (Zulu)" },
] as const;

export const languageCodes = languages.map((language) => language.code);

export const themeValues = ["system", "light", "dark"] as const;

/** How much room the interface gives content (user_preferences.density). */
export const densityValues = ["spacious", "compact"] as const;

/** Where the legacy /app redirect and signed-in entry points land. */
export const landingValues = ["now", "seasons", "templates"] as const;

/** How dates are presented across the surfaces that honour it. */
export const dateStyleValues = ["day_month_year", "month_day_year", "iso"] as const;

export const weeklyReviewDayOptions = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
] as const;

/**
 * Time zone choices. The IANA list comes from the runtime, so the
 * server component computes it once and hands it to the form (no
 * client/server list drift). 'UTC' is not an IANA zone name in the
 * runtime list, so it is prepended explicitly — the database default
 * and the profiles of users who never chose a zone rely on it.
 */
export function getTimezoneList(): string[] {
  try {
    const list = Intl.supportedValuesOf("timeZone");
    if (Array.isArray(list) && list.length > 0) {
      return ["UTC", ...(list as string[])];
    }
  } catch {
    // Older runtimes without supportedValuesOf — fall back below.
  }
  return [
    "UTC",
    "Africa/Johannesburg",
    "Africa/Lagos",
    "Africa/Nairobi",
    "America/Chicago",
    "America/Los_Angeles",
    "America/New_York",
    "Asia/Dubai",
    "Asia/Kolkata",
    "Asia/Shanghai",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Australia/Sydney",
    "Europe/Berlin",
    "Europe/London",
    "Europe/Paris",
  ];
}

/* ── Schemas ────────────────────────────────────────────────────────── */

export const bioSchema = z
  .string()
  .trim()
  .max(280, "Keep your introduction under 280 characters.")
  .optional()
  .or(z.literal(""));

export const profileUpdateSchema = z.object({
  displayName: displayNameSchema,
  username: usernameSchema,
  bio: bioSchema,
  timezone: z
    .string()
    .min(1, "Choose a time zone.")
    .refine(
      (value) => getTimezoneList().includes(value),
      "Choose a time zone from the list."
    ),
  country: z
    .union([z.enum(countryCodes as unknown as [string, ...string[]]), z.literal("")])
    .optional(),
  preferredLanguage: z.enum(languageCodes as unknown as [string, ...string[]]),
});

/**
 * Appearance & experience preferences — how Yep presents itself to
 * this person. Every value maps to a real effect: theme and reduced
 * motion drive the design tokens, density drives the spacing tokens,
 * date style drives the shared date formatter, default landing drives
 * the signed-in entry redirect, and the two toggles gate optional
 * encouragement copy and in-app hints.
 */
export const experiencePreferencesSchema = z.object({
  theme: z.enum(themeValues),
  reducedMotion: z.boolean(),
  density: z.enum(densityValues),
  dateStyle: z.enum(dateStyleValues),
  defaultLanding: z.enum(landingValues),
  motivationalMessages: z.boolean(),
  informationalPrompts: z.boolean(),
});

/**
 * Notification & rhythm preferences. Reminders toggle the weekly-review
 * reminder preference stored on the account; scheduling style and the
 * weekly review day shape the rhythm hints around Episodes.
 */
export const notificationsPreferencesSchema = z.object({
  remindersEnabled: z.boolean(),
  schedulingStyle: z
    .string()
    .trim()
    .max(60, "Keep scheduling style under 60 characters.")
    .optional()
    .or(z.literal("")),
  weeklyReviewDay: z
    .number()
    .int()
    .min(0)
    .max(6)
    .nullable(),
});

/* Avatar rules live in ./avatar.ts (shared with browser + storage). */

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ExperiencePreferencesInput = z.infer<typeof experiencePreferencesSchema>;
export type NotificationsPreferencesInput = z.infer<typeof notificationsPreferencesSchema>;
