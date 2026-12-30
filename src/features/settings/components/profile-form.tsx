"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import {
  countries,
  languages,
} from "@/lib/validation/profile";
import { saveProfileAction } from "@/server/auth/settings-actions";

/**
 * Profile editor — display name, username, personal introduction, time
 * zone, country and language. The time zone list is computed
 * server-side and handed in as a prop, so client and server validate
 * against one source.
 */
export function ProfileForm({
  profile,
  timezones,
}: {
  profile: {
    display_name: string | null;
    username: string | null;
    bio: string | null;
    timezone: string;
    country: string | null;
    preferred_language: string;
  };
  timezones: string[];
}) {
  const [state, formAction] = useActionState(saveProfileAction, idleState);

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
        label="Display name"
        htmlFor="displayName"
        error={fieldError("displayName")}
        hint="How Yep greets you across the app."
      >
        <Input
          id="displayName"
          name="displayName"
          type="text"
          required
          maxLength={60}
          defaultValue={profile.display_name ?? ""}
          placeholder="e.g. Alex Mokoena"
          invalid={Boolean(fieldError("displayName"))}
        />
      </Field>

      <Field
        label="Username"
        htmlFor="username"
        error={fieldError("username")}
        hint="3–30 lowercase letters, numbers or underscores. Optional."
        optional
      >
        <Input
          id="username"
          name="username"
          type="text"
          maxLength={30}
          defaultValue={profile.username ?? ""}
          placeholder="e.g. alex_m"
          invalid={Boolean(fieldError("username"))}
        />
      </Field>

      <Field
        label="A few words about you"
        htmlFor="bio"
        error={fieldError("bio")}
        hint="An optional short introduction, kept private to your account."
        optional
      >
        <Textarea
          id="bio"
          name="bio"
          rows={3}
          maxLength={280}
          defaultValue={profile.bio ?? ""}
          placeholder="e.g. Training for my first 10k and finally learning the guitar."
          invalid={Boolean(fieldError("bio"))}
        />
      </Field>

      <Field
        label="Time zone"
        htmlFor="timezone"
        error={fieldError("timezone")}
        hint="Your scenes and episodes are anchored to this time zone."
      >
        <Select
          id="timezone"
          name="timezone"
          required
          defaultValue={profile.timezone}
          invalid={Boolean(fieldError("timezone"))}
        >
          {timezones.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Country"
        htmlFor="country"
        error={fieldError("country")}
        hint="Used to format dates and (later) payments. Optional."
        optional
      >
        <Select
          id="country"
          name="country"
          defaultValue={profile.country ?? ""}
          invalid={Boolean(fieldError("country"))}
        >
          <option value="">Not set</option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Preferred language"
        htmlFor="preferredLanguage"
        error={fieldError("preferredLanguage")}
        hint="Yep's interface is English today — your choice is saved for when more languages arrive."
      >
        <Select
          id="preferredLanguage"
          name="preferredLanguage"
          required
          defaultValue={profile.preferred_language || "en"}
          invalid={Boolean(fieldError("preferredLanguage"))}
        >
          {languages.map((language) => (
            <option key={language.code} value={language.code}>
              {language.name}
            </option>
          ))}
        </Select>
      </Field>

      <div>
        <SubmitButton size="lg">Save profile</SubmitButton>
      </div>
    </form>
  );
}
