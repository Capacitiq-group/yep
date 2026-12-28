"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import {
  planningFrequencyValues,
  planningStyleValues,
  reminderPreferenceValues,
  type PlanningFrequency,
  type PlanningStyle,
  type ReminderPreference,
} from "@/lib/validation/onboarding";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import {
  planningFrequencyOptions,
  planningStyleOptions,
  reminderPermissionNote,
  reminderPreferenceOptions,
} from "@/features/onboarding/steps";

import { ChoiceCard, ChoiceGroup } from "@/features/onboarding/components/choice-card";
import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 5 — How you prefer to work. Three single-choice groups:
 * planning frequency, planning style and reminder preference.
 * Device notification permissions are never requested here.
 */
export function WorkStyleStep({
  planningFrequency,
  planningStyle,
  reminderPreference,
}: {
  planningFrequency: string | null;
  planningStyle: string | null;
  reminderPreference: string | null;
}) {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  const matches = (value: string, saved: string | null) =>
    value === saved;

  return (
    <form action={formAction} className="flex flex-col gap-8" noValidate>
      <input type="hidden" name="step" value="5" />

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
        legend="Planning frequency"
        hint="How often you'd like a planning moment. Flexible is a perfectly good answer."
      >
        {planningFrequencyOptions.map((option) => (
          <ChoiceCard
            key={option.value}
            kind="radio"
            name="planningFrequency"
            value={option.value}
            label={option.label}
            description={option.description}
            defaultChecked={matches(
              option.value,
              planningFrequencyValues.includes(
                planningFrequency as PlanningFrequency
              )
                ? planningFrequency
                : null
            )}
          />
        ))}
      </ChoiceGroup>

      <ChoiceGroup
        legend="Planning style"
        hint="How much structure feels right to you."
      >
        {planningStyleOptions.map((option) => (
          <ChoiceCard
            key={option.value}
            kind="radio"
            name="planningStyle"
            value={option.value}
            label={option.label}
            description={option.description}
            defaultChecked={matches(
              option.value,
              planningStyleValues.includes(planningStyle as PlanningStyle)
                ? planningStyle
                : null
            )}
          />
        ))}
      </ChoiceGroup>

      <ChoiceGroup legend="Reminders" hint={reminderPermissionNote}>
        {reminderPreferenceOptions.map((option) => (
          <ChoiceCard
            key={option.value}
            kind="radio"
            name="reminderPreference"
            value={option.value}
            label={option.label}
            description={option.description}
            defaultChecked={matches(
              option.value,
              reminderPreferenceValues.includes(
                reminderPreference as ReminderPreference
              )
                ? reminderPreference
                : null
            )}
          />
        ))}
      </ChoiceGroup>

      <StepNav backHref="/onboarding/step/4">
        <SubmitButton size="lg">Continue</SubmitButton>
      </StepNav>
    </form>
  );
}
