"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import { startingPathOptions } from "@/features/onboarding/steps";

import { ChoiceCard, ChoiceGroup } from "@/features/onboarding/components/choice-card";
import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 7 — Your starting point. Three genuinely open paths; none of
 * them forces a goal, consumes AI credits or invents a plan on the
 * user's behalf. The choice is saved and the wizard moves to the
 * completion screen; every path stays reachable from the app later.
 */
export function StartingPointStep({
  startingPath,
}: {
  startingPath: string | null;
}) {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="step" value="7" />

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
        legend="Choose your first move"
        hint="Pick one to continue — you can change direction whenever you like."
      >
        {startingPathOptions.map((option) => (
          <ChoiceCard
            key={option.value}
            kind="radio"
            name="startingPath"
            value={option.value}
            label={option.label}
            description={option.description}
            required
            defaultChecked={option.value === startingPath}
          />
        ))}
      </ChoiceGroup>

      <StepNav backHref="/onboarding/step/6">
        <SubmitButton size="lg">Continue</SubmitButton>
      </StepNav>
    </form>
  );
}
