"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import type { LifeCategory } from "@/lib/validation/onboarding";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import { lifeCategoryOptions } from "@/features/onboarding/steps";

import { ChoiceCard, ChoiceGroup } from "@/features/onboarding/components/choice-card";
import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 3 — Focus areas. Multi-select cards with one short, meaningful
 * explanation each. One, several or none — all honest answers.
 */
export function FocusAreasStep({
  lifeCategories,
}: {
  lifeCategories: string[];
}) {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  const selected = new Set(lifeCategories);

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="step" value="3" />

      {state.status === "success" ? (
        <Alert variant="success" title={state.title ?? "Saved"}>
          {state.message}
        </Alert>
      ) : null}
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not saved"}>
          {state.message}
        </Alert>
      ) : null}

      <ChoiceGroup
        legend="Areas you would like to work on"
        hint="Choose any that matter to you right now — leaving all of them unchecked is fine too."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {lifeCategoryOptions.map((option) => (
            <ChoiceCard
              key={option.value}
              kind="checkbox"
              name="lifeCategories"
              value={option.value}
              label={option.label}
              description={option.description}
              defaultChecked={selected.has(option.value as LifeCategory)}
            />
          ))}
        </div>
      </ChoiceGroup>

      <StepNav backHref="/onboarding/step/2">
        <SubmitButton size="lg">Continue</SubmitButton>
      </StepNav>
    </form>
  );
}
