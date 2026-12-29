"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { createActivityAction } from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * "Add an activity" dialog (Stage 07 §13). Opens from the Season page,
 * from a milestone's card (prefilled), or from Today's Scene. When the
 * user has several active Seasons, a season chooser picks where it
 * lands. Small and specific beats big and vague — the description
 * nudges that way.
 */
export interface AddActivityDialogProps {
  /** The seasons the activity may land in (1 for the Season page). */
  seasons: Array<{ id: string; title: string }>;
  /** Milestones per season id (only those are offered). */
  milestonesBySeason: Record<string, Array<{ id: string; title: string }>>;
  /** Preselected season id. */
  initialSeasonId?: string;
  /** Preselected milestone id ("" = no milestone). */
  initialMilestoneId?: string;
  /** Preselected due date, e.g. today's Scene. */
  initialDueDate?: string;
  open: boolean;
  onClose: () => void;
}

export function AddActivityDialog({
  seasons,
  milestonesBySeason,
  initialSeasonId,
  initialMilestoneId = "",
  initialDueDate,
  open,
  onClose,
}: AddActivityDialogProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(createActivityAction, idleState);
  const router = useRouter();

  const [seasonId, setSeasonId] = useState(initialSeasonId ?? seasons[0]?.id ?? "");
  const [milestoneId, setMilestoneId] = useState(initialMilestoneId);

  // Reset the whole island each time the dialog opens. Deriving the
  // reset from a prop change DURING RENDER (the recommended React
  // pattern) avoids setState-in-effect cascades entirely.
  const [openTracker, setOpenTracker] = useState(false);
  const [formKey, setFormKey] = useState(0);
  if (open !== openTracker) {
    setOpenTracker(open);
    if (open) {
      setSeasonId(initialSeasonId ?? seasons[0]?.id ?? "");
      setMilestoneId(initialMilestoneId);
      setFormKey((key) => key + 1);
    }
  }

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  const milestones = milestonesBySeason[seasonId] ?? [];
  // A milestone picked for another season isn't valid here — derive the
  // effective value during render instead of correcting it in an effect.
  const effectiveMilestoneId = milestones.some((milestone) => milestone.id === milestoneId)
    ? milestoneId
    : "";

  return (
    <Dialog open={open} onClose={onClose} title="Add an activity" size="md">
      <form key={formKey} action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="seasonId" value={seasonId} />

        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not added"}>
            {state.message}
          </Alert>
        ) : null}

        {seasons.length > 1 ? (
          <Field label="For which Season?" htmlFor="add-activity-season">
            <Select
              id="add-activity-season"
              value={seasonId}
              onChange={(event) => setSeasonId(event.target.value)}
            >
              {seasons.map((season) => (
                <option key={season.id} value={season.id}>
                  {season.title}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        <Field label="What's the action?" htmlFor="add-activity-title" error={state.fieldErrors?.title}>
          <Input
            id="add-activity-title"
            name="title"
            required
            maxLength={200}
            placeholder="Small and specific beats big and vague"
          />
        </Field>
        <Field label="Notes" htmlFor="add-activity-description" optional>
          <Textarea id="add-activity-description" name="description" rows={2} maxLength={1000} />
        </Field>
        <Field
          label="Part of which milestone?"
          htmlFor="add-activity-milestone"
          optional
          hint="A Season can run on activities alone."
        >
          <Select
            id="add-activity-milestone"
            name="milestoneId"
            value={effectiveMilestoneId}
            onChange={(event) => setMilestoneId(event.target.value)}
          >
            <option value="">No milestone</option>
            {milestones.map((milestone) => (
              <option key={milestone.id} value={milestone.id}>
                {milestone.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Due on" htmlFor="add-activity-due" optional hint="Optional — dates guide, never police.">
            <DateInput id="add-activity-due" name="dueDate" defaultValue={initialDueDate ?? ""} />
          </Field>
          <Field label="Estimate (minutes)" htmlFor="add-activity-estimate" optional hint="1–600.">
            <Input id="add-activity-estimate" name="estimatedMinutes" type="number" min={1} max={600} />
          </Field>
          <Field label="Priority" htmlFor="add-activity-priority">
            <Select id="add-activity-priority" name="priority" defaultValue="normal">
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </Select>
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("secondary", "md")}>
            Cancel
          </button>
          <SubmitButton>Add activity</SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}
