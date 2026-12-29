import { Suspense } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";

import { OnboardingProgress } from "@/features/onboarding/components/onboarding-progress";
import { AboutYouStep } from "@/features/onboarding/components/about-you-step";
import { CompletionStep } from "@/features/onboarding/components/completion-step";
import { FirstFocusStep } from "@/features/onboarding/components/first-focus-step";
import { FocusAreasStep } from "@/features/onboarding/components/focus-areas-step";
import { ReasonsStep } from "@/features/onboarding/components/reasons-step";
import { StartingPointStep } from "@/features/onboarding/components/starting-point-step";
import { WelcomeStep } from "@/features/onboarding/components/welcome-step";
import { WorkStyleStep } from "@/features/onboarding/components/work-style-step";
import { getOnboardingStep } from "@/features/onboarding/steps";
import { parseOnboardingStep } from "@/lib/validation/onboarding";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { getProfile } from "@/server/auth/profile-service";
import {
  getOnboardingRow,
  getOnboardingStatus,
} from "@/server/onboarding/service";
import { requireUser } from "@/server/auth/session";

/**
 * The wizard steps, one URL each: `/onboarding/step/1` … `/onboarding/step/8`.
 *
 * Server-enforced sequence: a signed-in user may revisit any step up
 * to their saved pointer (answers are refilled from the database), but
 * never skip ahead of it — entering a higher step redirects back to
 * the resume step. Completed users are sent straight to the app by the
 * layout gate. Refreshing, signing out and returning, or abandoning
 * mid-way all resume from the database, never from browser state.
 */
export const instant = false;

interface StepPageProps {
  params: Promise<{ step: string }>;
}

export async function generateMetadata({ params }: StepPageProps) {
  const { step } = await params;
  const meta = getOnboardingStep(parseOnboardingStep(step));
  return {
    title: `${meta.label} — Getting started — Yep`,
    description: meta.lead,
  };
}

export default async function OnboardingStepPage({ params }: StepPageProps) {
  const { step } = await params;
  return (
    <Suspense fallback={<StepFallback />}>
      <StepContent stepParam={step} />
    </Suspense>
  );
}

async function StepContent({ stepParam }: { stepParam: string }) {
  // Session-dependent content renders at request time (see layout).
  await io();

  const user = await requireUser("/onboarding");
  const status = await getOnboardingStatus(user.id);
  if (status.completed) {
    redirect("/app/now");
  }

  const requested = parseOnboardingStep(stepParam);
  if (requested > status.currentStep) {
    redirect(`/onboarding/step/${status.currentStep}`);
  }

  const row = await getOnboardingRow(user.id);
  const meta = getOnboardingStep(requested);

  // Step 2 shows the current avatar; signed URLs keep the bucket private.
  const profile = requested === 2 ? await getProfile(user.id) : null;
  const avatarPreviewUrl =
    profile?.avatar_url && requested === 2
      ? await getAvatarSignedUrl(user.id, profile.avatar_url)
      : null;

  return (
    <div className="flex flex-col gap-8">
      <OnboardingProgress step={requested} />

      <div className="flex flex-col gap-3">
        <h1 className="font-display text-h2 font-extrabold tracking-tight text-ink">
          {meta.heading}
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-ink-secondary">
          {meta.lead}
        </p>
      </div>

      {requested === 1 ? <WelcomeStep /> : null}

      {requested === 2 ? (
        <AboutYouStep
          userId={user.id}
          avatarPreviewUrl={avatarPreviewUrl}
          displayName={profile?.display_name ?? user.displayNameFallback}
          occupationStatus={row?.occupation_status ?? null}
        />
      ) : null}

      {requested === 3 ? (
        <FocusAreasStep lifeCategories={row?.life_categories ?? []} />
      ) : null}

      {requested === 4 ? (
        <ReasonsStep
          joiningReasons={row?.joining_reasons ?? []}
          joiningNotes={row?.joining_notes ?? null}
        />
      ) : null}

      {requested === 5 ? (
        <WorkStyleStep
          planningFrequency={row?.planning_frequency ?? null}
          planningStyle={row?.planning_style ?? null}
          reminderPreference={row?.reminder_preference ?? null}
        />
      ) : null}

      {requested === 6 ? (
        <FirstFocusStep
          firstFocusTitle={row?.first_focus_title ?? null}
          firstFocusOutcome={row?.first_focus_outcome ?? null}
        />
      ) : null}

      {requested === 7 ? (
        <StartingPointStep startingPath={row?.starting_path ?? null} />
      ) : null}

      {requested === 8 ? (
        <CompletionStep startingPath={row?.starting_path ?? null} />
      ) : null}
    </div>
  );
}

function StepFallback() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <span className="sr-only">Loading your onboarding step</span>
      <div className="h-2 w-full max-w-xs animate-pulse rounded-pill bg-surface-muted" />
      <div className="h-8 w-3/4 animate-pulse rounded-lg bg-surface-muted" />
      <div className="h-16 w-full animate-pulse rounded-card bg-surface-muted" />
    </div>
  );
}
