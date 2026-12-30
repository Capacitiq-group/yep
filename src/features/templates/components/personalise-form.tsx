"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Checkbox, Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import type { TemplateDefinition } from "@/features/templates/types";
import { saveTemplateSelectionAction } from "@/server/templates/actions";

/**
 * Personalisation form — "Use this template" (Stage 06).
 *
 * The user shapes their own copy: name, outcome, rhythm, an optional
 * target date, and which milestones and activities to keep. Submitting
 * saves a personalised selection to their account (never the shared
 * template) and confirms honestly: the plan-building engine that turns
 * a selection into a living plan arrives in the next update.
 */

export interface PersonaliseFormProps {
  template: TemplateDefinition;
}

/** Planning rhythm choices, shared with the copy-editing form. */
export const frequencyOptions: { value: string; label: string }[] = [
  { value: "", label: "No fixed rhythm yet" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "flexible", label: "Flexible — when it makes sense" },
];

export function PersonaliseForm({ template }: PersonaliseFormProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(
    saveTemplateSelectionAction,
    idleState
  );

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-6">
        <Alert variant="success" title={state.title ?? "Saved"}>
          {state.message ?? "Your personalised template is saved to your account."}
        </Alert>
        <div className="rounded-card border border-border bg-surface p-6">
          <h2 className="font-display text-h3 font-bold text-ink">
            What happens next
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Your personalised copy of &ldquo;{template.name}&rdquo; is stored
            safely, with the milestones and activities you kept. Turn it into
            a real Season whenever you&apos;re ready — every part stays yours
            to change, and the original template is untouched.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            Nothing about the shared template changed — this is your private
            starting point.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {state.selectionId ? (
            <Link
              href={`/app/seasons/new/template/${state.selectionId}`}
              className={buttonStyles("primary", "md")}
            >
              Start your Season now
            </Link>
          ) : null}
          <Link href="/app/seasons" className="text-sm font-bold text-accent-strong hover:underline">
            My Seasons
          </Link>
          <Link
            href="/app/templates"
            className="text-sm font-bold text-accent-strong hover:underline"
          >
            Back to the Template Library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="templateId" value={template.slug} />

      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not saved"}>
          {state.message}
        </Alert>
      ) : null}

      <div className="rounded-card border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-display text-h3 font-bold text-ink">Your copy</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          Everything below is yours to change. The original template stays
          untouched for everyone else.
        </p>

        <div className="mt-6 flex flex-col gap-5">
          <Field
            label="What will you call it?"
            htmlFor="plan-name"
            hint="For example “Driving licence by summer” or just the template name."
            error={state.fieldErrors?.planName}
          >
            <Input
              id="plan-name"
              name="planName"
              defaultValue={template.name}
              required
              maxLength={120}
            />
          </Field>

          <Field
            label="What are you working towards?"
            htmlFor="plan-outcome"
            optional
            hint="The outcome from the template, in your own words — or your own goal entirely."
          >
            <Textarea
              id="plan-outcome"
              name="desiredOutcome"
              rows={3}
              defaultValue={template.outcome}
              maxLength={2000}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Planning rhythm"
              htmlFor="plan-frequency"
              optional
              hint="How often you expect to check in. Purely for you — no reminders are scheduled in this update."
            >
              <Select id="plan-frequency" name="planningFrequency" defaultValue="">
                {frequencyOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Target date"
              htmlFor="plan-date"
              optional
              hint="A date you're working towards — not a deadline Yep will police."
            >
              <Input
                id="plan-date"
                name="targetDate"
                type="date"
              />
            </Field>
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-display text-h3 font-bold text-ink">
          Keep the parts that fit
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          Uncheck anything that doesn&rsquo;t apply to you. What you keep is
          saved as your personal starting structure.
        </p>

        <fieldset className="mt-6">
          <legend className="text-sm font-bold text-ink">Milestones</legend>
          <div className="mt-3 flex flex-col gap-3">
            {template.milestones.map((milestone) => (
              <Checkbox
                key={milestone.id}
                name="milestones"
                value={milestone.id}
                defaultChecked
                label={milestone.title}
                hint={milestone.description}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-8">
          <legend className="text-sm font-bold text-ink">Activities</legend>
          <div className="mt-3 flex flex-col gap-6">
            {template.milestones.map((milestone) => {
              const activities = template.activities.filter(
                (activity) => activity.milestoneId === milestone.id
              );
              if (activities.length === 0) return null;
              return (
                <div key={milestone.id}>
                  <p className="data-label">{milestone.title}</p>
                  <div className="mt-2 flex flex-col gap-3">
                    {activities.map((activity) => (
                      <Checkbox
                        key={activity.id}
                        name="activities"
                        value={activity.id}
                        defaultChecked
                        label={activity.title}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg" className="min-w-44">
          Save my personalised template
        </SubmitButton>
        <Link
          href={`/app/templates/${template.slug}`}
          className="text-sm font-bold text-ink-secondary hover:text-ink hover:underline"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
