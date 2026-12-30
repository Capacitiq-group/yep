"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioOption } from "@/components/ui/radio-group";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { activityPriorityMeta, outcomeMeta, outcomeOrder } from "@/features/seasons/lifecycle";
import type { ActivityOutcomeValue } from "@/features/seasons/types";
import { describeDueDate, formatShortDate } from "@/lib/utils/dates";
import {
  detourActivityAction,
  markWaitingAction,
  recordOutcomeAction,
  resolveWaitingAction,
  setMilestoneStatusAction,
} from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";
import { activityVisual, milestoneVisuals } from "../mapping";
import type { Selection } from "./world-scene";
import type { WorldData } from "../types";

/**
 * The contextual information panel (Stage 09 §7).
 *
 * The world's interface layer: selecting anything in the environment —
 * by pointer, keyboard or the fallback view — opens this panel instead
 * of a modal, so the place stays visible and the user stays oriented.
 * Everything here talks to the REAL activity and milestone system (the
 * same server actions the Season workspace uses); the panel is the
 * only place actions live, which is also why it renders unchanged
 * when the 3D layer can't (the fallback and the guide both host it).
 *
 * Non-modal by design: Escape closes, focus moves in on open, and no
 * scroll position or pointer input is held hostage.
 */

interface SelectionPanelProps {
  data: WorldData;
  selection: Exclude<Selection, null>;
  onClose: () => void;
  onSelect: (selection: Selection) => void;
}

const milestoneBadge: Record<string, { label: string; variant: "positive" | "accent" | "neutral" }> = {
  reached: { label: "Reached", variant: "positive" },
  next: { label: "Next destination", variant: "accent" },
  ahead: { label: "Ahead", variant: "neutral" },
};

const activityBadge: Record<
  string,
  { label: string; variant: "positive" | "warning" | "accent" | "info" | "neutral" }
> = {
  today: { label: "Today", variant: "accent" },
  overdue: { label: "Past its date", variant: "warning" },
  upcoming: { label: "Coming up", variant: "neutral" },
  someday: { label: "No date yet", variant: "neutral" },
  waiting: { label: "Waiting", variant: "info" },
};

export function SelectionPanel({ data, selection, onClose, onSelect }: SelectionPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="complementary"
      aria-label={selection.type === "activity" ? "Activity details" : "Milestone details"}
      className="pointer-events-auto absolute inset-x-3 bottom-3 flex max-h-[62%] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-dialog outline-none motion-safe:duration-(--duration-standard) motion-safe:ease-out-soft sm:inset-x-auto sm:right-4 sm:top-16 sm:bottom-4 sm:max-h-none sm:w-[24rem]"
    >
      {selection.type === "activity" ? (
        <ActivityPanel data={data} activityId={selection.id} onClose={onClose} />
      ) : (
        <MilestonePanel
          data={data}
          milestoneId={selection.id}
          onClose={onClose}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}

/* ── Shared panel chrome ────────────────────────────────────────────── */

function PanelHeader({
  title,
  badge,
  onClose,
}: {
  title: string;
  badge: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-divider px-4 py-3 sm:px-5">
      <div className="min-w-0">
        {badge}
        <h3 className="mt-1 font-display text-lg font-bold leading-snug text-ink">{title}</h3>
      </div>
      <IconButton variant="tertiary" size="sm" aria-label="Close details" onClick={onClose}>
        <X size={17} strokeWidth={2} aria-hidden="true" />
      </IconButton>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">{label}</span>
      <span className="text-right text-sm font-bold text-ink">{value}</span>
    </div>
  );
}

/* ── Activity panel ─────────────────────────────────────────────────── */

function ActivityPanel({
  data,
  activityId,
  onClose,
}: {
  data: WorldData;
  activityId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const activity = data.activities.find((a) => a.id === activityId);

  const [outcomeState, outcomeAction] = useActionState<FormActionState, FormData>(
    recordOutcomeAction,
    idleState
  );
  const [waitingState, waitingAction] = useActionState<FormActionState, FormData>(
    markWaitingAction,
    idleState
  );
  useDialogSuccess(outcomeState, () => router.refresh());
  useDialogSuccess(waitingState, () => router.refresh());

  const [pending, startTransition] = useTransition();
  const [resolveError, setResolveError] = useState<string | null>(null);

  if (!activity) {
    return (
      <div className="flex flex-col gap-4 p-5">
        <p className="text-sm leading-relaxed text-ink-secondary">
          This step is no longer open — the world moved on, honestly.
        </p>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Back to the world
        </Button>
      </div>
    );
  }

  const visual = activityVisual(activity, data.today);
  const badge = activityBadge[visual];
  const milestone = activity.milestoneId
    ? data.milestones.find((m) => m.id === activity.milestoneId)
    : null;
  const due = activity.dueDate ? describeDueDate(activity.dueDate, data.today) : null;

  const runResolveWaiting = () => {
    setResolveError(null);
    startTransition(async () => {
      const result = await resolveWaitingAction(activity.id);
      if (!result.ok) setResolveError(result.error ?? "That change didn't work.");
      else router.refresh();
    });
  };

  return (
    <div className="flex min-h-0 flex-col overflow-y-auto">
      <PanelHeader
        title={activity.title}
        badge={<Badge variant={badge.variant}>{badge.label}</Badge>}
        onClose={onClose}
      />

      <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-2">
          {due ? <MetaRow label="Due" value={due.label} /> : null}
          <MetaRow label="Priority" value={activityPriorityMeta[activity.priority].label} />
          {milestone ? <MetaRow label="Toward" value={milestone.title} /> : null}
        </div>

        {activity.description ? (
          <p className="text-sm leading-relaxed text-ink-secondary">{activity.description}</p>
        ) : null}

        {activity.status === "waiting" ? (
          <div className="rounded-xl border border-sky-border bg-sky-soft p-4">
            <p className="text-sm font-bold text-ink">Resting at the Waiting Shore</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Waiting on: {activity.waitingReason}
              {activity.waitingInvolved ? ` — ${activity.waitingInvolved}` : ""}
              {activity.waitingFollowUp
                ? ` · follow up ${formatShortDate(activity.waitingFollowUp, data.today)}`
                : ""}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              loading={pending}
              onClick={runResolveWaiting}
            >
              Dependency resolved — back to open
            </Button>
            {resolveError ? (
              <Alert variant="error" title="Not changed" className="mt-3">
                {resolveError}
              </Alert>
            ) : null}
          </div>
        ) : (
          <ActivityActions
            activityId={activity.id}
            today={data.today}
            outcomeState={outcomeState}
            outcomeAction={outcomeAction}
            waitingState={waitingState}
            waitingAction={waitingAction}
          />
        )}
      </div>
    </div>
  );
}

function ActivityActions({
  activityId,
  today,
  outcomeState,
  outcomeAction,
  waitingState,
  waitingAction,
}: {
  activityId: string;
  today: string;
  outcomeState: FormActionState;
  outcomeAction: (formData: FormData) => void;
  waitingState: FormActionState;
  waitingAction: (formData: FormData) => void;
}) {
  const id = useId();
  const router = useRouter();
  const [openForm, setOpenForm] = useState<"outcome" | "detour" | "waiting" | null>(null);
  const [outcomeChoice, setOutcomeChoice] = useState<ActivityOutcomeValue>("done");

  const [detourError, setDetourError] = useState<string | null>(null);
  const [detourDone, setDetourDone] = useState<string | null>(null);
  const [, startDetour] = useTransition();

  const runDetour = (formData: FormData) => {
    const title = String(formData.get("title") ?? "");
    const dueDate = String(formData.get("dueDate") ?? "");
    setDetourError(null);
    setDetourDone(null);
    startDetour(async () => {
      const result = await detourActivityAction(activityId, title, dueDate);
      if (!result.ok) {
        setDetourError(result.error ?? "Couldn't create the step.");
      } else {
        setDetourDone("The smaller step is on the path — the original stays open beside it.");
        router.refresh();
      }
    });
  };

  const closesActivity = outcomeMeta[outcomeChoice].closesActivity;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" onClick={() => toggle(openForm, setOpenForm, "outcome")}>
          Record outcome
        </Button>
        <Button variant="secondary" size="sm" onClick={() => toggle(openForm, setOpenForm, "detour")}>
          Smaller step
        </Button>
        <Button variant="secondary" size="sm" onClick={() => toggle(openForm, setOpenForm, "waiting")}>
          Waiting on something?
        </Button>
      </div>

      {openForm === "outcome" ? (
        <form action={outcomeAction} className="flex flex-col gap-4 rounded-xl border border-border bg-canvas p-4">
          <input type="hidden" name="activityId" value={activityId} />
          <input type="hidden" name="outcome" value={outcomeChoice} />
          <RadioGroup legend="What honestly happened?" aria-label="Outcome">
            {outcomeOrder.map((value) => (
              <RadioOption
                key={value}
                value={value}
                label={outcomeMeta[value].label}
                description={outcomeMeta[value].description}
                checked={outcomeChoice === value}
                onChange={() => setOutcomeChoice(value)}
              />
            ))}
          </RadioGroup>

          <Field label="A note for later you (optional)" htmlFor={`${id}-note`}>
            <Textarea id={`${id}-note`} name="note" rows={2} maxLength={2000} placeholder="What actually happened?" />
          </Field>

          {outcomeChoice === "partial" ? (
            <>
              <Field label="What moved forward?" htmlFor={`${id}-achieved`}>
                <Textarea id={`${id}-achieved`} name="achieved" rows={2} maxLength={1000} />
              </Field>
              <Field label="What still needs doing?" htmlFor={`${id}-remaining`}>
                <Textarea id={`${id}-remaining`} name="remaining" rows={2} maxLength={1000} />
              </Field>
            </>
          ) : null}

          {closesActivity ? null : (
            <Field
              label="A kinder date, if it needs one (optional)"
              htmlFor={`${id}-newdue`}
              hint={`Today is ${formatShortDate(today, today)}.`}
            >
              <DateInput id={`${id}-newdue`} name="newDueDate" min={today} />
            </Field>
          )}

          {outcomeState.status === "error" ? (
            <Alert variant="error" title={outcomeState.title ?? "Not recorded"}>
              {outcomeState.message}
            </Alert>
          ) : null}
          {outcomeState.status === "success" ? (
            <Alert variant="success" title={outcomeState.title ?? "Recorded"}>
              {outcomeState.message}
            </Alert>
          ) : null}

          <div className="flex items-center gap-2">
            <SubmitButton variant="primary" size="sm">
              Save honestly
            </SubmitButton>
            <Button variant="tertiary" size="sm" onClick={() => setOpenForm(null)} type="button">
              Close
            </Button>
          </div>
        </form>
      ) : null}

      {openForm === "detour" ? (
        <form action={runDetour} className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4">
          <p className="text-xs leading-relaxed text-ink-secondary">
            One smaller, shame-free next step — the original stays open beside it.
          </p>
          <Field label="The smaller step" htmlFor={`${id}-detour-title`}>
            <Input
              id={`${id}-detour-title`}
              name="title"
              required
              maxLength={160}
              placeholder="Just the first ten minutes…"
            />
          </Field>
          <Field label="Due (optional)" htmlFor={`${id}-detour-due`}>
            <DateInput id={`${id}-detour-due`} name="dueDate" min={today} />
          </Field>
          {detourError ? (
            <Alert variant="error" title="Not created">
              {detourError}
            </Alert>
          ) : null}
          {detourDone ? (
            <Alert variant="success" title="Step added">
              {detourDone}
            </Alert>
          ) : null}
          <div className="flex items-center gap-2">
            <SubmitButton variant="primary" size="sm">
              Add the step
            </SubmitButton>
            <Button variant="tertiary" size="sm" onClick={() => setOpenForm(null)} type="button">
              Close
            </Button>
          </div>
        </form>
      ) : null}

      {openForm === "waiting" ? (
        <form action={waitingAction} className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4">
          <input type="hidden" name="activityId" value={activityId} />
          <p className="text-xs leading-relaxed text-ink-secondary">
            Out of your hands, on the record, never counted against you.
          </p>
          <Field label="What are you waiting on?" htmlFor={`${id}-waiting-reason`}>
            <Textarea id={`${id}-waiting-reason`} name="reason" rows={2} required maxLength={500} />
          </Field>
          <Field label="Who or what is involved? (optional)" htmlFor={`${id}-waiting-involved`}>
            <Input id={`${id}-waiting-involved`} name="involved" maxLength={120} />
          </Field>
          <Field label="Follow up on (optional)" htmlFor={`${id}-waiting-followup`}>
            <DateInput id={`${id}-waiting-followup`} name="expectedFollowUp" min={today} />
          </Field>
          {waitingState.status === "error" ? (
            <Alert variant="error" title={waitingState.title ?? "Not saved"}>
              {waitingState.message}
            </Alert>
          ) : null}
          <div className="flex items-center gap-2">
            <SubmitButton variant="primary" size="sm">
              Rest it at the shore
            </SubmitButton>
            <Button variant="tertiary" size="sm" onClick={() => setOpenForm(null)} type="button">
              Close
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function toggle(
  current: "outcome" | "detour" | "waiting" | null,
  setOpen: (value: "outcome" | "detour" | "waiting" | null) => void,
  form: "outcome" | "detour" | "waiting"
): void {
  setOpen(current === form ? null : form);
}

/* ── Milestone panel ────────────────────────────────────────────────── */

function MilestonePanel({
  data,
  milestoneId,
  onClose,
  onSelect,
}: {
  data: WorldData;
  milestoneId: string;
  onClose: () => void;
  onSelect: (selection: Selection) => void;
}) {
  const router = useRouter();
  const milestone = data.milestones.find((m) => m.id === milestoneId);
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!milestone) {
    return (
      <div className="flex flex-col gap-4 p-5">
        <p className="text-sm leading-relaxed text-ink-secondary">
          This destination isn&apos;t part of the active Season anymore.
        </p>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Back to the world
        </Button>
      </div>
    );
  }

  const visual =
    milestoneVisuals(data.milestones)[
      data.milestones.findIndex((m) => m.id === milestone.id)
    ] ?? "ahead";
  const badge = milestoneBadge[visual];
  const linkedActivities = data.activities.filter((a) => a.milestoneId === milestone.id);
  const isNext = visual === "next" && milestone.status === "active";

  const runMarkReached = () => {
    setActionError(null);
    startTransition(async () => {
      const result = await setMilestoneStatusAction(milestone.id, "completed");
      if (!result.ok) setActionError(result.error ?? "That change didn't work.");
      else {
        setConfirmOpen(false);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex min-h-0 flex-col overflow-y-auto">
      <PanelHeader
        title={milestone.title}
        badge={<Badge variant={badge.variant}>{badge.label}</Badge>}
        onClose={onClose}
      />

      <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-2">
          {milestone.targetDate ? (
            <MetaRow
              label="Aiming for"
              value={formatShortDate(milestone.targetDate, data.today)}
            />
          ) : null}
          <MetaRow
            label="Position"
            value={`Destination ${milestone.position + 1}`}
          />
        </div>

        {milestone.description ? (
          <p className="text-sm leading-relaxed text-ink-secondary">{milestone.description}</p>
        ) : null}

        {badge === milestoneBadge.reached ? (
          <Alert variant="success" title="You reached this one">
            A destination behind you now — the record stays yours forever.
          </Alert>
        ) : null}

        {linkedActivities.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Open steps toward this
            </p>
            {linkedActivities.map((activity) => (
              <button
                key={activity.id}
                type="button"
                onClick={() => onSelect({ type: "activity", id: activity.id })}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-left text-sm font-bold text-ink transition-colors duration-(--duration-fast) ease-out-soft hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1">{activity.title}</span>
                <Badge variant={activityBadge[activityVisual(activity, data.today)]?.variant ?? "neutral"}>
                  {activityBadge[activityVisual(activity, data.today)]?.label ?? "Open"}
                </Badge>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">
            No open steps toward this destination right now.
          </p>
        )}

        {isNext ? (
          <div className="flex flex-col gap-2">
            <Button variant="primary" size="sm" onClick={() => setConfirmOpen(true)}>
              Mark as reached
            </Button>
            <p className="text-xs leading-relaxed text-ink-muted">
              Do this only when it&apos;s genuinely done — the world reflects the truth, always.
            </p>
          </div>
        ) : null}

        {actionError ? (
          <Alert variant="error" title="Not changed">
            {actionError}
          </Alert>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={runMarkReached}
        title={`Mark “${milestone.title}” as reached?`}
        body="The beacon will join your reached destinations and the record will note it in your Timeline of Proof. Only confirm what truly happened."
        confirmLabel="Yes — it's reached"
        loading={pending}
      />
    </div>
  );
}
