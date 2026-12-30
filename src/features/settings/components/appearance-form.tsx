"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { RadioGroup, RadioOption } from "@/components/ui/radio-group";
import { SubmitButton } from "@/components/ui/submit-button";
import { Switch } from "@/components/ui/switch";
import { ThemeSwitcher } from "@/components/theme/theme-toggle";
import { idleState } from "@/lib/auth/action-state";
import { useHydrated } from "@/components/theme/use-hydrated";
import { useTheme } from "@/components/theme/theme-provider";
import { isThemePreference } from "@/lib/theme";
import { saveExperienceAction } from "@/server/auth/settings-actions";
import {
  dateStyleLabels,
  dateStyleValues,
  densityLabels,
  densityValues,
  landingLabels,
  landingValues,
  type DateStyle,
  type Density,
  type LandingValue,
} from "@/features/settings/experience";

/**
 * Appearance & experience editor — every control here changes how Yep
 * actually presents itself to this user, and each choice is persisted
 * to the account so it follows them across devices:
 *
 *  - theme + reduced motion → the shared design-token engine;
 *  - density → the compact spacing rules on the document root;
 *  - date style → the shared date formatter wherever dates render;
 *  - default landing → the signed-in entry redirect;
 *  - encouragement + hints → optional copy gated across the app.
 */
export function AppearanceForm({
  preferences,
}: {
  preferences: {
    theme: string;
    reduced_motion: boolean;
    density: string;
    date_style: string;
    default_landing: string;
    motivational_messages: boolean;
    informational_prompts: boolean;
  };
}) {
  const [state, formAction] = useActionState(saveExperienceAction, idleState);
  const hydrated = useHydrated();
  const { setDensity, density } = useTheme();

  return (
    <form
      action={formAction}
      className="flex flex-col gap-6"
      onChange={(event) => {
        // Live-apply density like the theme switcher does — the saved
        // value still only changes when the form is submitted.
        const target = event.target;
        if (
          target instanceof HTMLInputElement &&
          target.name === "density" &&
          (densityValues as string[]).includes(target.value)
        ) {
          setDensity(target.value as Density);
        }
      }}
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

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label="Appearance"
          htmlFor="theme"
          hint="Light, dark, or follow your device. Saved to your account."
        >
          <ThemeSwitcher
            name="theme"
            defaultValue={
              isThemePreference(preferences.theme) ? preferences.theme : "system"
            }
          />
        </Field>

        <Field
          label="Content density"
          htmlFor="density"
          hint="How much room the interface gives your content."
        >
          <RadioGroup>
            {densityValues.map((value) => (
              <RadioOption
                key={value}
                name="density"
                value={value}
                label={densityLabels[value]}
                defaultChecked={hydrated ? density === value : preferences.density === value}
              />
            ))}
          </RadioGroup>
        </Field>
      </div>

      <Switch
        name="reducedMotion"
        label="Reduce motion"
        hint="Calms movement across the app, including the 3D world."
        defaultChecked={preferences.reduced_motion}
      />

      <Switch
        name="motivationalMessages"
        label="Show encouragement"
        hint="Occasional warm lines in the Template Library and empty states. Turn off for plain facts only."
        defaultChecked={preferences.motivational_messages}
      />

      <Switch
        name="informationalPrompts"
        label="Show hints and gentle nudges"
        hint="Small reminders like verifying your email or how personalisation works."
        defaultChecked={preferences.informational_prompts}
      />

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label="Date style"
          htmlFor="dateStyle"
          hint="How dates read across the pages that show them."
        >
          <Select
            id="dateStyle"
            name="dateStyle"
            defaultValue={preferences.date_style}
          >
            {dateStyleValues.map((value) => (
              <option key={value} value={value}>
                {dateStyleLabels[value as DateStyle]}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Default landing"
          htmlFor="defaultLanding"
          hint="Where Yep takes you when you arrive in the app."
        >
          <Select
            id="defaultLanding"
            name="defaultLanding"
            defaultValue={preferences.default_landing}
          >
            {landingValues.map((value) => (
              <option key={value} value={value}>
                {landingLabels[value as LandingValue]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div>
        <SubmitButton size="lg">Save experience preferences</SubmitButton>
      </div>
    </form>
  );
}
