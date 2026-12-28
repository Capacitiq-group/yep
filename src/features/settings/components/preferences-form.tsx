"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { themeValues, weeklyReviewDayOptions } from "@/lib/validation/profile";
import { savePreferencesAction } from "@/server/auth/settings-actions";

/**
 * Preferences editor — Stage 02 scope: theme choice (stored now,
 * applied with the theme release), scheduling style, weekly review
 * day, reminder opt-in and reduced motion. Values persist to
 * user_preferences; the jsonb columns give later stages room to grow
 * without migrations.
 */
export function PreferencesForm({
  preferences,
}: {
  preferences: {
    theme: string;
    scheduling_style: string | null;
    weekly_review_day: number | null;
    reduced_motion: boolean;
    remindersEnabled: boolean;
  };
}) {
  const [state, formAction] = useActionState(savePreferencesAction, idleState);

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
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
        label="Theme"
        htmlFor="theme"
        error={fieldError("theme")}
        hint="Light and dark themes apply when the theme switch ships. Your choice is saved now."
      >
        <Select id="theme" name="theme" defaultValue={preferences.theme}>
          {themeValues.map((value) => (
            <option key={value} value={value}>
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Scheduling style"
        htmlFor="schedulingStyle"
        error={fieldError("schedulingStyle")}
        hint='How you like to plan your days — e.g. "mornings only" or "one focus block". Optional.'
        optional
      >
        <Input
          id="schedulingStyle"
          name="schedulingStyle"
          type="text"
          maxLength={60}
          defaultValue={preferences.scheduling_style ?? ""}
          placeholder="e.g. Mornings only"
          invalid={Boolean(fieldError("schedulingStyle"))}
        />
      </Field>

      <Field
        label="Weekly review day"
        htmlFor="weeklyReviewDay"
        error={fieldError("weeklyReviewDay")}
        hint="When your weekly episode review should land. Optional."
        optional
      >
        <Select
          id="weeklyReviewDay"
          name="weeklyReviewDay"
          defaultValue={preferences.weekly_review_day === null ? "" : String(preferences.weekly_review_day)}
        >
          <option value="">No weekly review</option>
          {weeklyReviewDayOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>

      <Checkbox
        id="remindersEnabled"
        name="remindersEnabled"
        defaultChecked={preferences.remindersEnabled}
        label="Send me reminders"
        hint="Gentle nudges about your upcoming scenes. Delivery channels arrive with notifications."
      />

      <Checkbox
        id="reducedMotion"
        name="reducedMotion"
        defaultChecked={preferences.reduced_motion}
        label="Reduce motion in the interface"
        hint="Calms transitions and hover movement. Your system setting is always respected too."
      />

      <div>
        <SubmitButton size="lg">Save preferences</SubmitButton>
      </div>
    </form>
  );
}
