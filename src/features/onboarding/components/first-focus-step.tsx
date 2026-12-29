"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import {
  firstFocusOutcomeMaxLength,
  firstFocusTitleMaxLength,
} from "@/lib/validation/onboarding";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import { firstFocusReassurance } from "@/features/onboarding/steps";

import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 6 (Stage 08) — Your first focus. Two optional questions that
 * give the first Season a running start: what to work on first, and
 * what progress would look like. Both flow into the Season builder as
 * prefilled, fully editable draft answers — skipping either starts
 * from a blank slate, and nothing here is a commitment.
 */
export function FirstFocusStep({
  firstFocusTitle,
  firstFocusOutcome,
}: {
  firstFocusTitle: string | null;
  firstFocusOutcome: string | null;
}) {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="step" value="6" />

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

      <Field
        label="What would you like to work on first?"
        htmlFor="firstFocusTitle"
        error={state.fieldErrors?.firstFocusTitle}
        hint="Name the direction, not the deadline. e.g. “Get my driving licence”, “Build my savings cushion”, “Feel calmer about money”."
        optional
      >
        <Input
          id="firstFocusTitle"
          name="firstFocusTitle"
          defaultValue={firstFocusTitle ?? ""}
          maxLength={firstFocusTitleMaxLength}
          placeholder="The one thing on your mind right now"
          invalid={Boolean(state.fieldErrors?.firstFocusTitle)}
        />
      </Field>

      <Field
        label="What would progress look like?"
        htmlFor="firstFocusOutcome"
        error={state.fieldErrors?.firstFocusOutcome}
        hint="Describe it so future-you knows it when you see it. A sentence or two is plenty."
        optional
      >
        <Textarea
          id="firstFocusOutcome"
          name="firstFocusOutcome"
          rows={3}
          maxLength={firstFocusOutcomeMaxLength}
          defaultValue={firstFocusOutcome ?? ""}
          placeholder="e.g. A week where money decisions don't keep me up at night."
          invalid={Boolean(state.fieldErrors?.firstFocusOutcome)}
        />
      </Field>

      <p className="text-sm leading-relaxed text-ink-secondary">
        {firstFocusReassurance}
      </p>

      <StepNav backHref="/onboarding/step/5">
        <SubmitButton size="lg">Continue</SubmitButton>
      </StepNav>
    </form>
  );
}
