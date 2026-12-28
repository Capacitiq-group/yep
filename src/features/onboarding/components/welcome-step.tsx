"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import {
  conceptIntroductions,
  welcomeReassurance,
} from "@/features/onboarding/steps";

import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 1 — Welcome. Introduces Yep and its philosophy in four short
 * bento cards. There is nothing to answer, but Continue still saves:
 * it moves the persisted step pointer to 2, so the server-enforced
 * sequence (never skip ahead of the saved pointer) lets the user into
 * the next step — and a user who bails here resumes exactly here.
 */
export function WelcomeStep() {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  return (
    <div className="flex flex-col gap-6">
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not saved"}>
          {state.message}
        </Alert>
      ) : null}

      <p className="text-base leading-relaxed text-ink">
        {welcomeReassurance}
      </p>

      <ul className="grid gap-4 sm:grid-cols-2">
        {conceptIntroductions.map((concept) => (
          <li key={concept.title}>
            <Card className="h-full">
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-h3 font-bold text-ink">
                  {concept.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {concept.body}
                </p>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <form action={formAction} className="flex flex-col gap-6" noValidate>
        <input type="hidden" name="step" value="1" />
        <StepNav>
          <SubmitButton size="lg">Continue</SubmitButton>
        </StepNav>
      </form>
    </div>
  );
}
