"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { AvatarUpload } from "@/features/settings/components/avatar-upload";
import { idleState } from "@/lib/auth/action-state";
import {
  occupationStatusValues,
  type OccupationStatus,
} from "@/lib/validation/onboarding";
import { saveOnboardingStepAction } from "@/server/onboarding/actions";
import { occupationStatusOptions } from "@/features/onboarding/steps";

import { ChoiceCard, ChoiceGroup } from "@/features/onboarding/components/choice-card";
import { StepNav } from "@/features/onboarding/components/step-nav";

/**
 * Step 2 — About you. Preferred name (optional), profile picture
 * (reuses the existing Stage 02 avatar infrastructure, including its
 * own upload form — rendered OUTSIDE the step form so forms never
 * nest) and current situation (optional).
 */
export function AboutYouStep({
  userId,
  avatarPreviewUrl,
  displayName,
  occupationStatus,
}: {
  userId: string;
  avatarPreviewUrl: string | null;
  displayName: string | null;
  occupationStatus: string | null;
}) {
  const [state, formAction] = useActionState(saveOnboardingStepAction, idleState);

  return (
    <div className="flex flex-col gap-6">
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

      {/* Profile picture — the existing avatar system, its own form. */}
      <div>
        <h2 className="text-sm font-bold text-ink">
          Profile picture
          <span className="ml-1.5 font-sans text-xs font-semibold text-ink-secondary">
            (optional)
          </span>
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          A face for your account. You can add or change this any time in
          Myself.
        </p>
        <div className="mt-4">
          <AvatarUpload
            userId={userId}
            previewUrl={avatarPreviewUrl}
            displayName={displayName}
          />
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-6" noValidate>
        <input type="hidden" name="step" value="2" />

        <Field
          label="Preferred name"
          htmlFor="preferredName"
          error={state.fieldErrors?.preferredName}
          hint="How Yep greets you across the app."
          optional
        >
          <Input
            id="preferredName"
            name="preferredName"
            type="text"
            maxLength={60}
            defaultValue={displayName ?? ""}
            placeholder="e.g. Alex Mokoena"
            invalid={Boolean(state.fieldErrors?.preferredName)}
          />
        </Field>

        <ChoiceGroup
          legend="Current situation"
          hint="Optional — helps Yep understand your context. Skip it if you prefer."
        >
          {occupationStatusOptions.map((option) => (
            <ChoiceCard
              key={option.value}
              kind="radio"
              name="occupationStatus"
              value={option.value}
              label={option.label}
              defaultChecked={
                occupationStatusValues.includes(
                  occupationStatus as OccupationStatus
                ) && option.value === occupationStatus
              }
            />
          ))}
        </ChoiceGroup>

        <StepNav backHref="/onboarding/step/1">
          <SubmitButton size="lg">Continue</SubmitButton>
        </StepNav>
      </form>
    </div>
  );
}
