"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Switch } from "@/components/ui/switch";
import { idleState } from "@/lib/auth/action-state";
import { saveNotificationsAction } from "@/server/auth/settings-actions";
import { weeklyReviewDayOptions } from "@/lib/validation/profile";

/**
 * Notifications & rhythm editor. The reminders switch stores the
 * weekly-review reminder preference on the account; scheduling style
 * and the review day describe how the user's week is paced. Honest
 * scope: reminders inside the app honour this today; email/push
 * delivery arrives with the notifications stage — the switch never
 * pretends to control channels that do not exist yet.
 */
export function NotificationsForm({
  preferences,
}: {
  preferences: {
    remindersEnabled: boolean;
    scheduling_style: string | null;
    weekly_review_day: number | null;
  };
}) {
  const [state, formAction] = useActionState(saveNotificationsAction, idleState);

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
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

      <Switch
        name="remindersEnabled"
        label="Weekly review reminders"
        hint="A gentle in-app nudge towards your weekly Episode review on the day you choose."
        defaultChecked={preferences.remindersEnabled}
      />

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label="Weekly review day"
          htmlFor="weeklyReviewDay"
          hint="The day your weeks wrap up — reviews are anchored to it."
        >
          <Select
            id="weeklyReviewDay"
            name="weeklyReviewDay"
            defaultValue={
              preferences.weekly_review_day === null
                ? ""
                : String(preferences.weekly_review_day)
            }
          >
            <option value="">No fixed day</option>
            {weeklyReviewDayOptions.map((option) => (
              <option key={option.value} value={String(option.value)}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Scheduling style"
          htmlFor="schedulingStyle"
          error={state.fieldErrors?.schedulingStyle}
          hint="A note to yourself about how you plan — e.g. mornings, weekends-only."
          optional
        >
          <Input
            id="schedulingStyle"
            name="schedulingStyle"
            type="text"
            maxLength={60}
            defaultValue={preferences.scheduling_style ?? ""}
            placeholder="e.g. Early mornings, weekends for deep work"
            invalid={Boolean(state.fieldErrors?.schedulingStyle)}
          />
        </Field>
      </div>

      <div>
        <SubmitButton size="lg">Save notification preferences</SubmitButton>
      </div>
    </form>
  );
}
