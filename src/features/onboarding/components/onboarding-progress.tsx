import { ProgressBar } from "@/components/ui/progress";

import { getOnboardingStep, onboardingSteps } from "@/features/onboarding/steps";

/**
 * Onboarding progress indicator — a deterministic measure of real
 * position in the wizard (step N of 7), never an estimate of success.
 * Server-safe: rendered by the step pages, above the step content.
 */
export function OnboardingProgress({ step }: { step: number }) {
  const meta = getOnboardingStep(step);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="eyebrow text-accent-strong">
          Step {step} of {onboardingSteps.length}
        </p>
        <p className="text-sm font-bold text-ink-secondary">{meta.label}</p>
      </div>
      <ProgressBar
        value={step}
        max={onboardingSteps.length}
        label={`Onboarding progress: step ${step} of ${onboardingSteps.length}`}
        size="sm"
      />
    </div>
  );
}
