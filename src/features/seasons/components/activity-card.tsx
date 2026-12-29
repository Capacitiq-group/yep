"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  Clock3,
  Hourglass,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  Route,
  Trash2,
} from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonStyles, IconButton } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { RadioGroup, RadioOption } from "@/components/ui/radio-group";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { activityPriorityMeta, activityStatusMeta, outcomeMeta, outcomeOrder } from "@/features/seasons/lifecycle";
import type {
  ActivityOutcomeValue,
  SeasonActivity,
} from "@/features/seasons/types";
import { describeDueDate, formatShortDate } from "@/lib/utils/dates";
import {
  deleteActivityAction,
  detourActivityAction,
  markWaitingAction,
  moveActivityAction,
  recordOutcomeAction,
  resolveWaitingAction,
  setActivityStatusAction,
  updateActivityAction,
} from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * One activity with its complete, honest interaction set (Stage 07
 * §13/§17/§18/§20/§21):
 *
 *  - Outcomes: Done / Couldn't / Done differently / Partial progress —
 *    recorded deliberately, never automatically. Couldn't and Partial
 *    keep the activity open (honesty, zero shame) with an optional
 *    reschedule.
 *  - Detour: turn a stuck activity into one smaller next step.
 *  - Waiting Room: park it on an external dependency without shame.
 *  - Edit / reschedule / pause / resume / drop / restore / reorder.
 */

export interface ActivityCardProps {
  activity: SeasonActivity;
  milestones: Array<{ id: string; title: string }>;
  today: string;
  waiting?: { reason: string; involved: string | null; expectedFollowUp: string | null };
  latestOutcome?: { outcome: string; note: string | null; achieved: string | null; remaining: string | null } | null;
  detourChildren?: SeasonActivity[];
  showReorder?: boolean;
  /** Restrict to compact read-only + Done flows (Now Playing lists). */
  compact?: boolean;
}

export function ActivityCard({
  activity,
  milestones,
  today,
  waiting,
  latestOutcome,
  detourChildren,
  showReorder = false,
  compact = false,
}: ActivityCardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [detourOpen, setDetourOpen] = useState(false);
  const [waitingOpen, setWaitingOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const statusMeta = activityStatusMeta[activity.status];
  const due = activity.dueDate
    ? describeDueDate(activity.dueDate, today)
    : null;

  const runStatus = (status: "todo" | "paused" | "cancelled") => {
    setActionError(null);
    startTransition(async () => {
      const result = await setActivityStatusAction(activity.id, status);
      if (!result.ok) setActionError(result.error ?? "That change didn't work.");
      else router.refresh();
    });
  };

  const runMove = (direction: "up" | "down") => {
    setActionError(null);
    startTransition(async () => {
      const result = await moveActivityAction(activity.id, direction);
      if (!result.ok) setActionError(result.error ?? "Couldn't reorder that.");
      else router.refresh();
    });
  };

  const runResolveWaiting = () => {
    setActionError(null);
    startTransition(async () => {
      const result = await resolveWaitingAction(activity.id);
      if (!result.ok) setActionError(result.error ?? "Couldn't resolve that.");
      else router.refresh();
    });
  };

  const isDone = activity.status === "done";
  const isWaiting = activity.status === "waiting" && Boolean(waiting);

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                "text-sm font-bold " + (isDone ? "text-ink-secondary line-through" : "text-ink")
              }
            >
              {activity.title}
            </span>
            {activity.status !== "todo" ? <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge> : null}
            {activity.priority !== "normal" && activity.status !== "done" ? (
              <Badge variant="outline">{activityPriorityMeta[activity.priority].label} priority</Badge>
            ) : null}
            {due && activity.status !== "done" ? (
              <Badge variant={due.tone === "overdue" ? "warning" : due.tone === "today" ? "accent" : "neutral"}>
                {due.tone === "overdue" ? "Slipped" : "Due"} · {due.label}
              </Badge>
            ) : null}
            {activity.estimatedMinutes ? (
              <span className="text-xs text-ink-muted">~{activity.estimatedMinutes} min</span>
            ) : null}
          </div>

          {activity.description ? (
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{activity.description}</p>
          ) : null}

          {isWaiting && waiting ? (
            <div className="mt-2 rounded-md border border-sky-border bg-sky-soft px-3 py-2 text-sm text-ink-secondary">
              <span className="font-bold text-ink">Waiting:</span> {waiting.reason}
              {waiting.involved ? ` — ${waiting.involved}` : ""}
              {waiting.expectedFollowUp ? ` (follow up ${formatShortDate(waiting.expectedFollowUp, today)})` : ""}
            </div>
          ) : null}

          {latestOutcome && (latestOutcome.note || latestOutcome.achieved || latestOutcome.remaining) ? (
            <p className="mt-1.5 text-xs text-ink-muted">
              {outcomeMeta[(latestOutcome.outcome as ActivityOutcomeValue) ?? "done"]?.label}:{" "}
              {latestOutcome.note ?? [latestOutcome.achieved, latestOutcome.remaining].filter(Boolean).join(" · ")}
            </p>
          ) : null}

          {detourChildren && detourChildren.length > 0 ? (
            <div className="mt-2 border-l-2 border-accent-border pl-3">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Smaller steps</p>
              {detourChildren.map((child) => (
                <p key={child.id} className="mt-1 text-sm text-ink-secondary">
                  <Route size={13} strokeWidth={2} className="mr-1.5 inline align-[-2px] text-accent-strong" aria-hidden="true" />
                  {child.title}
                </p>
              ))}
            </div>
          ) : null}
        </div>

        {!compact ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {showReorder ? (
              <IconButton
                size="sm"
                variant="tertiary"
                aria-label={`Move ${activity.title} up`}
                onClick={() => runMove("up")}
                disabled={pending}
              >
                <ArrowUp size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            ) : null}
            {showReorder ? (
              <IconButton
                size="sm"
                variant="tertiary"
                aria-label={`Move ${activity.title} down`}
                onClick={() => runMove("down")}
                disabled={pending}
              >
                <ArrowDown size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            ) : null}

            {activity.status === "todo" || activity.status === "paused" || activity.status === "cancelled" ? (
              <button
                type="button"
                onClick={() => setOutcomeOpen(true)}
                disabled={pending}
                className={buttonStyles("primary", "sm")}
              >
                <CircleCheck size={15} strokeWidth={2} aria-hidden="true" />
                Record an outcome
              </button>
            ) : null}
            {isWaiting ? (
              <button type="button" onClick={runResolveWaiting} disabled={pending} className={buttonStyles("primary", "sm")}>
                <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                Back in my hands
              </button>
            ) : null}
            {activity.status === "done" ? (
              <button
                type="button"
                onClick={() => runStatus("todo")}
                disabled={pending}
                className={buttonStyles("secondary", "sm")}
              >
                <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                Reopen
              </button>
            ) : null}
            {activity.status === "todo" ? (
              <IconButton size="sm" variant="tertiary" aria-label={`Pause ${activity.title}`} onClick={() => runStatus("paused")} disabled={pending}>
                <PauseCircle size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            ) : null}
            {activity.status === "paused" || activity.status === "cancelled" ? (
              <IconButton size="sm" variant="tertiary" aria-label={`Restore ${activity.title}`} onClick={() => runStatus("todo")} disabled={pending}>
                <PlayCircle size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            ) : null}
            {activity.status === "todo" ? (
              <IconButton size="sm" variant="tertiary" aria-label={`Detour ${activity.title}: make it smaller`} onClick={() => setDetourOpen(true)}>
                <Route size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            ) : null}
            {activity.status === "todo" || activity.status === "paused" ? (
              <IconButton size="sm" variant="tertiary" aria-label={`Mark ${activity.title} as waiting on something`} onClick={() => setWaitingOpen(true)}>
                <Hourglass size={15} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            ) : null}
            <IconButton size="sm" variant="tertiary" aria-label={`Edit ${activity.title}`} onClick={() => setEditOpen(true)}>
              <Pencil size={15} strokeWidth={2} aria-hidden="true" />
            </IconButton>
            <IconButton size="sm" variant="tertiary" aria-label={`Delete ${activity.title}`} onClick={() => setDeleteOpen(true)}>
              <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          </div>
        ) : null}
      </div>

      {actionError ? (
        <p role="alert" className="mt-2 text-sm font-bold text-danger">
          {actionError}
        </p>
      ) : null}

      {/* ── Dialogs ─────────────────────────────────────────────────── */}
      <OutcomeDialog activity={activity} open={outcomeOpen} onClose={() => setOutcomeOpen(false)} />
      <DetourDialog activity={activity} today={today} open={detourOpen} onClose={() => setDetourOpen(false)} />
      <WaitingDialog activity={activity} open={waitingOpen} onClose={() => setWaitingOpen(false)} />
      <EditActivityDialog
        activity={activity}
        milestones={milestones}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />
      <ConfirmDialog
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          startTransition(async () => {
            const result = await deleteActivityAction(activity.id);
            if (!result.ok) setActionError(result.error ?? "Couldn't delete that.");
            else router.refresh();
          });
        }}
        title={`Delete "${activity.title}"?`}
        body="The activity and its recorded outcomes are removed. Timeline of Proof entries about completed work stay. Consider pausing instead if you may come back to it."
        confirmLabel="Delete activity"
        loading={pending}
      />
    </div>
  );
}

/* ── Outcome dialog (§18) ───────────────────────────────────────────── */

function OutcomeDialog({
  activity,
  open,
  onClose,
}: {
  activity: SeasonActivity;
  open: boolean;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<FormActionState, FormData>(recordOutcomeAction, idleState);
  const router = useRouter();
  const [outcome, setOutcome] = useState<ActivityOutcomeValue>("done");

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  const meta = outcomeMeta[outcome];

  return (
    <Dialog open={open} onClose={onClose} title={`How did "${activity.title}" go?`} size="md">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="activityId" value={activity.id} />

        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not recorded"}>
            {state.message}
          </Alert>
        ) : null}

        <RadioGroup legend="What actually happened?" hint="Every answer is a useful answer. Nothing is marked done just because you looked at it.">
          {outcomeOrder.map((value) => (
            <RadioOption
              key={value}
              name="outcome"
              value={value}
              label={outcomeMeta[value].label}
              description={outcomeMeta[value].description}
              checked={outcome === value}
              onChange={() => setOutcome(value)}
            />
          ))}
        </RadioGroup>

        {outcome === "partial" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="What was achieved?" htmlFor="outcome-achieved" optional>
              <Textarea id="outcome-achieved" name="achieved" rows={2} maxLength={1000} />
            </Field>
            <Field label="What remains?" htmlFor="outcome-remaining" optional>
              <Textarea id="outcome-remaining" name="remaining" rows={2} maxLength={1000} />
            </Field>
          </div>
        ) : null}

        {outcome === "couldnt" || outcome === "done_differently" ? (
          <Field
            label={outcome === "couldnt" ? "Anything worth noting? (optional)" : "How did you do it differently? (optional)"}
            htmlFor="outcome-note"
            optional
          >
            <Textarea id="outcome-note" name="note" rows={2} maxLength={2000} />
          </Field>
        ) : null}

        {!meta.closesActivity ? (
          <Field
            label="Pick it up again on"
            htmlFor="outcome-new-due"
            optional
            hint="Leave empty to keep it unscheduled."
          >
            <DateInput id="outcome-new-due" name="newDueDate" min={undefined} />
          </Field>
        ) : null}

        <p className="text-xs text-ink-secondary">
          {meta.closesActivity
            ? "Recording this closes the activity — it stays in your records and your story."
            : "The activity stays open — recorded honestly, without shame."}
        </p>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("secondary", "md")}>
            Cancel
          </button>
          <SubmitButton>Record outcome</SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}

/* ── Detour dialog (§20) ────────────────────────────────────────────── */

function DetourDialog({
  activity,
  today,
  open,
  onClose,
}: {
  activity: SeasonActivity;
  today: string;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(today);

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result = await detourActivityAction(activity.id, title, dueDate);
      if (!result.ok) {
        setError(result.error ?? "Couldn't create the smaller step.");
        return;
      }
      setTitle("");
      onClose();
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onClose={onClose} title="Take a Detour" size="md">
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-ink-secondary">
          <span className="font-bold text-ink">{activity.title}</span> feels big right now —
          that&apos;s information, not failure. What&apos;s the smallest step you could actually do?
        </p>
        <Field label="The smallest next step" htmlFor="detour-title">
          <Input
            id="detour-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            placeholder="e.g. Open the study material and read one page"
          />
        </Field>
        <Field label="Do it on" htmlFor="detour-due" optional hint="Today works well — small steps like starting now.">
          <DateInput id="detour-due" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </Field>
        {error ? (
          <p role="alert" className="text-sm font-bold text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("secondary", "md")}>
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={pending || title.trim().length === 0}
            className={buttonStyles("primary", "md")}
            aria-busy={pending || undefined}
          >
            <Route size={16} strokeWidth={2} aria-hidden="true" />
            {pending ? "Creating…" : "Create the smaller step"}
          </button>
        </div>
        <p className="text-xs text-ink-muted">
          The original activity stays open right where it is — the smaller step sits beside it.
        </p>
      </div>
    </Dialog>
  );
}

/* ── Waiting Room dialog (§21) ──────────────────────────────────────── */

function WaitingDialog({
  activity,
  open,
  onClose,
}: {
  activity: SeasonActivity;
  open: boolean;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<FormActionState, FormData>(markWaitingAction, idleState);
  const router = useRouter();

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  return (
    <Dialog open={open} onClose={onClose} title="Move it to the Waiting Room" size="md">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="activityId" value={activity.id} />
        <p className="text-sm leading-relaxed text-ink-secondary">
          <span className="font-bold text-ink">{activity.title}</span> depends on someone or
          something outside your hands. Park it honestly — it won&apos;t count against you while
          it&apos;s out of your control.
        </p>

        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not saved"}>
            {state.message}
          </Alert>
        ) : null}

        <Field label="What are you waiting for?" htmlFor="waiting-reason" error={state.fieldErrors?.reason}>
          <Input
            id="waiting-reason"
            name="reason"
            required
            maxLength={500}
            placeholder="e.g. A response to my application"
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Who's involved?" htmlFor="waiting-involved" optional>
            <Input id="waiting-involved" name="involved" maxLength={120} placeholder="e.g. City Driving School" />
          </Field>
          <Field label="Follow up on" htmlFor="waiting-followup" optional>
            <DateInput id="waiting-followup" name="expectedFollowUp" />
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("secondary", "md")}>
            Cancel
          </button>
          <SubmitButton>
            <Clock3 size={16} strokeWidth={2} aria-hidden="true" />
            Move to the Waiting Room
          </SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}

/* ── Edit dialog (§13) ──────────────────────────────────────────────── */

function EditActivityDialog({
  activity,
  milestones,
  open,
  onClose,
}: {
  activity: SeasonActivity;
  milestones: Array<{ id: string; title: string }>;
  open: boolean;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<FormActionState, FormData>(updateActivityAction, idleState);
  const router = useRouter();
  const [dueDate, setDueDate] = useState(activity.dueDate ?? "");

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  return (
    <Dialog open={open} onClose={onClose} title="Edit activity" size="md">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="activityId" value={activity.id} />

        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not saved"}>
            {state.message}
          </Alert>
        ) : null}

        <Field label="What's the action?" htmlFor="edit-activity-title" error={state.fieldErrors?.title}>
          <Input
            id="edit-activity-title"
            name="title"
            defaultValue={activity.title}
            required
            maxLength={200}
            invalid={Boolean(state.fieldErrors?.title)}
          />
        </Field>
        <Field label="Notes" htmlFor="edit-activity-description" optional>
          <Textarea
            id="edit-activity-description"
            name="description"
            rows={2}
            defaultValue={activity.description ?? ""}
            maxLength={1000}
          />
        </Field>
        <Field label="Part of which milestone?" htmlFor="edit-activity-milestone" optional hint="A Season can run on activities alone.">
          <Select id="edit-activity-milestone" name="milestoneId" defaultValue={activity.milestoneId ?? ""}>
            <option value="">No milestone</option>
            {milestones.map((milestone) => (
              <option key={milestone.id} value={milestone.id}>
                {milestone.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Due on" htmlFor="edit-activity-due" optional hint="Dates guide — they never police.">
            <DateInput
              id="edit-activity-due"
              name="dueDate"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </Field>
          <Field label="Estimate (minutes)" htmlFor="edit-activity-estimate" optional>
            <Input
              id="edit-activity-estimate"
              name="estimatedMinutes"
              type="number"
              min={1}
              max={600}
              defaultValue={activity.estimatedMinutes ?? ""}
            />
          </Field>
          <Field label="Priority" htmlFor="edit-activity-priority">
            <Select id="edit-activity-priority" name="priority" defaultValue={activity.priority}>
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
          <SubmitButton>Save changes</SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}
