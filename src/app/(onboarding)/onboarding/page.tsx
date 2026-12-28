import { Suspense } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";

import { requireUser } from "@/server/auth/session";
import { getOnboardingResumePath } from "@/server/onboarding/service";

/**
 * `/onboarding` — the onboarding entry point. Always redirects to the
 * user's saved step: step 1 for first-timers, the latest unfinished
 * step for returning users, the app home once onboarding is complete
 * (that last case is also enforced by the layout gate above; both
 * agree, so no loop is possible).
 */
export const instant = false;

export const metadata = {
  title: "Getting started — Yep",
  description:
    "Set up Yep at your own pace: one small intention is enough, and your progress saves as you go.",
};

export default function OnboardingEntryPage() {
  return (
    <Suspense fallback={<EntryFallback />}>
      <EntryRedirect />
    </Suspense>
  );
}

async function EntryRedirect(): Promise<React.ReactNode> {
  await io();
  const user = await requireUser("/onboarding");
  const resumePath = await getOnboardingResumePath(user.id);
  redirect(resumePath);
  // Unreachable (redirect throws) — keeps the component's JSX type.
  return null;
}

function EntryFallback() {
  return <p className="text-sm text-ink-secondary">Loading&hellip;</p>;
}
