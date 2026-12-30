import { redirect } from "next/navigation";
import { io } from "next/cache";

import { resolveLandingPath } from "@/features/settings/experience";
import { getPreferences } from "@/server/auth/profile-service";
import { getSessionUser } from "@/server/auth/session";

/**
 * Legacy application home. From Workstream 3 it honours the signed-in
 * user's default-landing preference (Myself → Experience): Now Playing
 * remains the default for everyone else, so old links to /app continue
 * to work (no dead URLs) while users who deliberately chose Seasons or
 * the Template Library land where they prefer. Unauthenticated visits
 * fall back to Now Playing; the guarded shell then redirects to login.
 */
export const instant = false;

export default async function AppIndexPage() {
  await io();
  const user = await getSessionUser();
  if (!user) {
    redirect("/app/now");
  }
  const preferences = await getPreferences(user.id);
  redirect(resolveLandingPath(preferences?.default_landing));
}
