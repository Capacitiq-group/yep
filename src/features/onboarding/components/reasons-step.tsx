"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import type { JoiningReason } from "@/lib/validation/onboarding";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import { joiningReasonOptions } from "@/features/onboarding/steps";

import { ChoiceCard, ChoiceGroup } from "@/features/onboarding/components/choice-card";
import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 4 — Reasons for joining. Multi-select, plus an optional free
 * text note. Nothing here is a commitment or a formal goal.
 */
export function ReasonsStep({
  joiningReasons,
  joiningNotes,
}: {
  joiningReasons: string[];
  joiningNotes: string | null;
}) {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  const selected = new Set(joiningReasons);

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="step" value="4" />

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

      <ChoiceGroup legend="What resonates with you right now?">
        {joiningReasonOptions.map((option) => (
          <ChoiceCard
            key={option.value}
            kind="checkbox"
            name="joiningReasons"
            value={option.value}
            label={option.label}
            defaultChecked={selected.has(option.value as JoiningReason)}
          />
        ))}
      </ChoiceGroup>

      <Field
        label="Is there something specific you have in mind?"
        htmlFor="joiningNotes"
        error={state.fieldErrors?.joiningNotes}
        hint="A sentence or two is plenty. This is a thought, not a goal — nothing is recorded as a commitment."
        optional
      >
        <Textarea
          id="joiningNotes"
          name="joiningNotes"
          rows={3}
          maxLength={500}
          defaultValue={joiningNotes ?? ""}
          placeholder="e.g. I'd like to finally finish my degree part-time."
          invalid={Boolean(state.fieldErrors?.joiningNotes)}
        />
      </Field>

      <StepNav backHref="/onboarding/step/3">
        <SubmitButton size="lg">Continue</SubmitButton>
      </StepNav>
    </form>
  );
}
