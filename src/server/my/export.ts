import "server-only";

import { getPreferences, getProfile } from "@/server/auth/profile-service";
import {
  listFavouriteSlugs,
  listTemplateSelections,
} from "@/server/templates/service";
import { listSeasons } from "@/server/seasons/service";

/**
 * Personal data export (Workstream 3, Myself → Privacy & my data).
 *
 * Builds a complete, machine-readable snapshot of everything the user
 * has stored in Yep: their profile row, preference row, template
 * favourites, personalised template copies and Season summaries. The
 * export contains only rows the user owns (every read is RLS-scoped
 * through the session client) and never contains credentials, tokens
 * or other users' data.
 *
 * The export is served by /api/my/data as a JSON download; keeping the
 * builder here means the shape is unit-testable without HTTP.
 */
export interface MyDataExport {
  format: "yep-personal-data-export";
  version: 1;
  exportedAt: string;
  account: {
    userId: string;
    email: string | null;
  };
  profile: Record<string, unknown> | null;
  preferences: Record<string, unknown> | null;
  templateFavourites: string[];
  personalisedTemplateCopies: unknown[];
  seasons: Array<Record<string, unknown>>;
}

export async function buildMyDataExport(
  userId: string,
  email: string | null
): Promise<MyDataExport> {
  // These reads fail soft (they return null / [] on error); an export
  // under partial failure still contains what could be read honestly.
  const [profile, preferences, favourites, copies, seasons] = await Promise.all([
    getProfile(userId),
    getPreferences(userId),
    listFavouriteSlugs(userId),
    listTemplateSelections(userId),
    listSeasons(userId),
  ]);

  return {
    format: "yep-personal-data-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    account: {
      userId,
      email,
    },
    profile: profile ? { ...profile } : null,
    preferences: preferences ? { ...preferences } : null,
    templateFavourites: [...favourites].sort(),
    personalisedTemplateCopies: copies.map((copy) => ({ ...copy })),
    seasons: seasons.map((summary) => ({
      season: { ...summary.season },
      milestoneCount: summary.milestoneCount,
      milestonesDone: summary.milestonesDone,
      activityCount: summary.activityCount,
      activitiesDone: summary.activitiesDone,
      activitiesOpen: summary.activitiesOpen,
    })),
  };
}
