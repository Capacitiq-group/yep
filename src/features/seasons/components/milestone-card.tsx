"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  Circle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonStyles, IconButton } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { milestoneStatusMeta } from "@/features/seasons/lifecycle";
import type { SeasonMilestone } from "@/features/seasons/types";
import { formatShortDate } from "@/lib/utils/dates";
import {
  createMilestoneAction,
  deleteMilestoneAction,
  moveMilestoneAction,
  setMilestoneStatusAction,
  updateMilestoneAction,
} from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * Milestone management (Stage 07 §12): create, edit, delete, reorder,
 * complete and reopen. Deleting a milestone never deletes its
 * activities — they keep their records and float to the Season's
 * general list. Milestones are optional throughout.
 */

export interface MilestoneDialogsProps {
  seasonId: string;
  open: boolean;
  onClose: () => void;
}

/** "Add a milestone" dialog. */
export function AddMilestoneDialog({ seasonId, open, onClose }: MilestoneDialogsProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(createMilestoneAction, idleState);
  const router = useRouter();

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  return (
    <Dialog open={open} onClose={onClose} title="Add a milestone" size="md">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="seasonId" value={seasonId} />
        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not added"}>
            {state.message}
          </Alert>
        ) : null}
        <Field label="What's the milestone?" htmlFor="add-milestone-title" error={state.fieldErrors?.title}>
          <Input
            id="add-milestone-title"
            name="title"
            required
            maxLength={200}
            placeholder="e.g. Pass the theory test"
          />
        </Field>
        <Field label="What makes it done?" htmlFor="add-milestone-description" optional>
          <Textarea id="add-milestone-description" name="description" rows={2} maxLength={1000} />
        </Field>
        <Field label="Aiming for" htmlFor="add-milestone-date" optional hint="Optional — dates guide, never police.">
          <DateInput id="add-milestone-date" name="targetDate" />
        </Field>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("secondary", "md")}>
            Cancel
          </button>
          <SubmitButton>Add milestone</SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}

export interface MilestoneCardProps {
  milestone: SeasonMilestone;
  showReorder: boolean;
  isFirst: boolean;
  isLast: boolean;
  /** Opens the add-activity dialog prefilled with this milestone. */
  onAddActivity: (milestoneId: string) => void;
}

export function MilestoneCard({ milestone, showReorder, isFirst, isLast, onAddActivity }: MilestoneCardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const statusMeta = milestoneStatusMeta[milestone.status];
  const isCompleted = milestone.status === "completed";

  const toggleComplete = () => {
    setError(null);
    startTransition(async () => {
      const result = await setMilestoneStatusAction(milestone.id, isCompleted ? "active" : "completed");
      if (!result.ok) setError(result.error ?? "That change didn't work.");
      else router.refresh();
    });
  };

  const move = (direction: "up" | "down") => {
    setError(null);
    startTransition(async () => {
      const result = await moveMilestoneAction(milestone.id, direction);
      if (!result.ok) setError(result.error ?? "Couldn't reorder that.");
      else router.refresh();
    });
  };

  return (
    <div className={isCompleted ? "rounded-lg border border-positive-soft bg-positive-soft/40 p-4" : "rounded-lg border border-border bg-surface p-4"}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isCompleted ? (
              <CircleCheck size={17} strokeWidth={2} className="shrink-0 text-positive" aria-hidden="true" />
            ) : (
              <Circle size={17} strokeWidth={2} className="shrink-0 text-ink-muted" aria-hidden="true" />
            )}
            <span className={"text-sm font-bold " + (isCompleted ? "text-ink-secondary" : "text-ink")}>
              {milestone.title}
            </span>
            <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge>
            {milestone.targetDate ? (
              <span className="text-xs text-ink-muted">aiming for {formatShortDate(milestone.targetDate)}</span>
            ) : null}
          </div>
          {milestone.description ? (
            <p className="mt-1.5 pl-6 text-sm leading-relaxed text-ink-secondary">{milestone.description}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {showReorder ? (
            <>
              <IconButton size="sm" variant="tertiary" aria-label={`Move ${milestone.title} up`} disabled={pending || isFirst} onClick={() => move("up")}>
                <ArrowUp size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
              <IconButton size="sm" variant="tertiary" aria-label={`Move ${milestone.title} down`} disabled={pending || isLast} onClick={() => move("down")}>
                <ArrowDown size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            </>
          ) : null}
          <button
            type="button"
            onClick={toggleComplete}
            disabled={pending}
            className={buttonStyles(isCompleted ? "secondary" : "primary", "sm")}
          >
            {isCompleted ? (
              <>
                <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                Reopen
              </>
            ) : (
              <>
                <CircleCheck size={15} strokeWidth={2} aria-hidden="true" />
                Mark reached
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onAddActivity(milestone.id)}
            className={buttonStyles("tertiary", "sm")}
          >
            <Plus size={15} strokeWidth={2} aria-hidden="true" />
            Add activity
          </button>
          <IconButton size="sm" variant="tertiary" aria-label={`Edit ${milestone.title}`} onClick={() => setEditOpen(true)}>
            <Pencil size={15} strokeWidth={2} aria-hidden="true" />
          </IconButton>
          <IconButton size="sm" variant="tertiary" aria-label={`Delete ${milestone.title}`} onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}

      <EditMilestoneDialog milestone={milestone} open={editOpen} onClose={() => setEditOpen(false)} />
      <ConfirmDialog
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          startTransition(async () => {
            const result = await deleteMilestoneAction(milestone.id);
            if (!result.ok) setError(result.error ?? "Couldn't delete that.");
            else router.refresh();
          });
        }}
        title={`Delete "${milestone.title}"?`}
        body="The milestone goes, but its activities are kept — they'll move to the Season's general list with all their records intact."
        confirmLabel="Delete milestone"
        loading={pending}
      />
    </div>
  );
}

function EditMilestoneDialog({
  milestone,
  open,
  onClose,
}: {
  milestone: SeasonMilestone;
  open: boolean;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<FormActionState, FormData>(updateMilestoneAction, idleState);
  const router = useRouter();

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  return (
    <Dialog open={open} onClose={onClose} title="Edit milestone" size="md">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="milestoneId" value={milestone.id} />
        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not saved"}>
            {state.message}
          </Alert>
        ) : null}
        <Field label="Milestone" htmlFor={`edit-milestone-title-${milestone.id}`} error={state.fieldErrors?.title}>
          <Input
            id={`edit-milestone-title-${milestone.id}`}
            name="title"
            defaultValue={milestone.title}
            required
            maxLength={200}
          />
        </Field>
        <Field label="What makes it done?" htmlFor={`edit-milestone-description-${milestone.id}`} optional>
          <Textarea
            id={`edit-milestone-description-${milestone.id}`}
            name="description"
            rows={2}
            defaultValue={milestone.description ?? ""}
            maxLength={1000}
          />
        </Field>
        <Field label="Aiming for" htmlFor={`edit-milestone-date-${milestone.id}`} optional>
          <DateInput
            id={`edit-milestone-date-${milestone.id}`}
            name="targetDate"
            defaultValue={milestone.targetDate ?? ""}
          />
        </Field>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("secondary", "md")}>
            Cancel
          </button>
          <SubmitButton>Save changes</SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}
