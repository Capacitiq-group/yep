"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { completeOnboardingAction } from "@/server/onboarding/actions";

export interface CompletionDestination {
  /** Allowlisted redirect target, computed server-side. */
  destination: string;
  label: string;
}

/**
 * Completion actions — the buttons that record onboarding completion
 * through the trusted server action and travel to the destination
 * chosen at the starting-point step. Destinations are computed and
 * allowlisted server-side (see `startingPathDestinations`); this
 * component only renders them. Real actions, honest errors: a failed
 * completion renders an inline alert rather than pretending.
 */
export function CompletionActions({
  primary,
  secondary,
}: {
  primary: CompletionDestination;
  secondary: CompletionDestination | null;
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
        {secondary ? (
          <form action={formAction}>
            <input type="hidden" name="destination" value={secondary.destination} />
            <SubmitButton variant="secondary" size="lg">
              {secondary.label}
            </SubmitButton>
          </form>
        ) : null}

        <form action={formAction}>
          <input type="hidden" name="destination" value={primary.destination} />
          <SubmitButton size="lg">{primary.label}</SubmitButton>
        </form>
      </div>
    </div>
  );
}
