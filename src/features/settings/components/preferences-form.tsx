"use client";

import { useActionState, useEffect, useRef } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/components/ui/submit-button";
import { ThemeSwitcher } from "@/components/theme/theme-toggle";
import { useTheme } from "@/components/theme/theme-provider";
import { idleState } from "@/lib/auth/action-state";
import { isThemePreference, type ThemePreference } from "@/lib/theme";
import { weeklyReviewDayOptions } from "@/lib/validation/profile";
import { savePreferencesAction } from "@/server/auth/settings-actions";

/**
 * Preferences editor — theme choice (applied instantly by the Stage 03
 * theme engine and stored to user_preferences on save), scheduling
 * style, weekly review day, reminder opt-in and reduced motion.
 *
 * Feedback: the inline alert keeps the persistent record of the save;
 * the theme itself repaints the moment the segmented control changes.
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
  const { setPreference, setReducedMotion } = useTheme();
  const submittedRef = useRef<{ theme: string; reducedMotion: boolean } | null>(null);

  // Mirror the saved values into the client theme engine so the
  // account's choice survives reloads on this device (the application
  // shell re-syncs from the server on the next visit as backstop).
  useEffect(() => {
    const submitted = submittedRef.current;
    if (state.status === "success" && submitted) {
      if (isThemePreference(submitted.theme)) {
        setPreference(submitted.theme as ThemePreference);
      }
      setReducedMotion(submitted.reducedMotion);
    }
  }, [state.status, setPreference, setReducedMotion]);

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        const formData = new FormData(event.currentTarget);
        submittedRef.current = {
          theme: String(formData.get("theme") ?? "system"),
          reducedMotion: formData.get("reducedMotion") === "on",
        };
      }}
      className="flex flex-col gap-5"
      noValidate
    >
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
        htmlFor="theme-option-light"
        error={fieldError("theme")}
        hint="Applies immediately on this device. Saving stores it to your account, and Yep follows your system setting when asked."
      >
        <ThemeSwitcher
          name="theme"
          defaultValue={(isThemePreference(preferences.theme) ? preferences.theme : "system") as ThemePreference}
        />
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

      <Switch
        id="remindersEnabled"
        name="remindersEnabled"
        defaultChecked={preferences.remindersEnabled}
        label="Send me reminders"
        hint="Gentle nudges about your upcoming scenes. Delivery channels arrive with notifications."
      />

      <Switch
        id="reducedMotion"
        name="reducedMotion"
        defaultChecked={preferences.reduced_motion}
        label="Reduce motion in the interface"
        hint="Calms transitions and hover movement immediately, and your system setting is always respected too."
      />

      <div>
        <SubmitButton size="lg">Save preferences</SubmitButton>
      </div>
    </form>
  );
}
