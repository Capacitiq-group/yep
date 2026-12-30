"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { Checkbox, Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import type { TemplateDefinition } from "@/features/templates/types";
import { frequencyOptions } from "@/features/templates/components/personalise-form";
import { updateTemplateSelectionAction } from "@/server/templates/actions";
import type { TemplateSelectionRecord } from "@/server/templates/service";

/**
 * Edit form for an existing personalised copy (Workstream 3).
 *
 * The copy stays bound to its original template: the fields offered are
 * exactly that template's milestones and activities, pre-checked with
 * what the user kept when they created the copy. The template id never
 * travels through the form — the server re-reads it from the user's own
 * row — so a copy can never be quietly moved onto another template.
 */
export function EditCopyForm({
  template,
  selection,
}: {
  template: TemplateDefinition;
  selection: TemplateSelectionRecord;
}) {
  const [state, formAction] = useActionState<FormActionState, FormData>(
    updateTemplateSelectionAction,
    idleState
  );

  // Items saved in the copy that the original template no longer
  // offers can't be rendered as checkboxes — say so honestly instead of
  // silently dropping them.
  const templateMilestoneIds = new Set(template.milestones.map((m) => m.id));
  const templateActivityIds = new Set(template.activities.map((a) => a.id));
  const orphanMilestones = selection.milestones.filter(
    (id) => !templateMilestoneIds.has(id)
  );
  const orphanActivities = selection.activities.filter(
    (id) => !templateActivityIds.has(id)
  );
  const hasOrphans = orphanMilestones.length + orphanActivities.length > 0;

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="selectionId" value={selection.id} />

      {state.status === "success" ? (
        <Alert variant="success" title={state.title ?? "Saved"}>
          {state.message ?? "Your changes are saved."}
        </Alert>
      ) : null}
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not saved"}>
          {state.message}
        </Alert>
      ) : null}

      {hasOrphans ? (
        <Alert variant="warning" title="Some saved items are no longer in the original template">
          Saving will drop {orphanMilestones.length + orphanActivities.length} item
          {orphanMilestones.length + orphanActivities.length === 1 ? "" : "s"} that
          the template no longer offers. Everything else stays exactly as you
          saved it.
        </Alert>
      ) : null}

      <div className="rounded-card border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-display text-h3 font-bold text-ink">Your copy</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          Based on &ldquo;{template.name}&rdquo;. The original template stays
          untouched for everyone else.
        </p>

        <div className="mt-6 flex flex-col gap-5">
          <Field
            label="What will you call it?"
            htmlFor="plan-name"
            hint="The name your copy carries into Season creation."
            error={state.fieldErrors?.planName}
          >
            <Input
              id="plan-name"
              name="planName"
              defaultValue={selection.planName}
              required
              maxLength={120}
            />
          </Field>

          <Field
            label="What are you working towards?"
            htmlFor="plan-outcome"
            optional
            hint="Your outcome, in your own words."
          >
            <Textarea
              id="plan-outcome"
              name="desiredOutcome"
              rows={3}
              defaultValue={selection.desiredOutcome ?? ""}
              maxLength={2000}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Planning rhythm"
              htmlFor="plan-frequency"
              optional
              hint="How often you expect to check in."
            >
              <Select
                id="plan-frequency"
                name="planningFrequency"
                defaultValue={selection.planningFrequency ?? ""}
              >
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
                defaultValue={selection.targetDate ?? ""}
              />
            </Field>
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-display text-h3 font-bold text-ink">
          Milestones and activities you keep
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          Adjust what this copy contains. Your changes only affect this copy —
          nothing else on your account or in the library.
        </p>

        <fieldset className="mt-6">
          <legend className="text-sm font-bold text-ink">Milestones</legend>
          <div className="mt-3 flex flex-col gap-3">
            {template.milestones.map((milestone) => (
              <Checkbox
                key={milestone.id}
                name="milestones"
                value={milestone.id}
                defaultChecked={selection.milestones.includes(milestone.id)}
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
                        defaultChecked={selection.activities.includes(activity.id)}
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
          Save changes
        </SubmitButton>
        <Link
          href="/app/templates"
          className="text-sm font-bold text-ink-secondary hover:text-ink hover:underline"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
