"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { completeOnboardingAction } from "@/server/onboarding/actions";

/**
 * Completion actions — the buttons that record onboarding completion
 * through the trusted server action and travel to the destination
 * chosen at the starting-point step. Real actions, honest errors:
 * a failed completion renders an inline alert rather than pretending.
 */
export function CompletionActions({
  showTemplateShortcut,
}: {
  showTemplateShortcut: boolean;
}) {
  const [state, formAction] = useActionState(completeOnboardingAction, idleState);

  return (
    <div className="flex flex-col gap-4">
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Couldn't complete"}>
          {state.message}
        </Alert>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        {showTemplateShortcut ? (
          <form action={formAction}>
            <input type="hidden" name="destination" value="/app/templates" />
            <SubmitButton variant="secondary" size="lg">
              Open the Template Library
            </SubmitButton>
          </form>
        ) : null}

        <form action={formAction}>
          <input type="hidden" name="destination" value="/app/now" />
          <SubmitButton size="lg">Go to Now Playing</SubmitButton>
        </form>
      </div>
    </div>
  );
}
