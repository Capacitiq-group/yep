"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { NotebookPen, Plus } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ActivityCard } from "@/features/seasons/components/activity-card";
import { AddActivityDialog } from "@/features/seasons/components/add-activity-dialog";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import type { DailyScene, SeasonActivity } from "@/features/seasons/types";
import { saveSceneAction } from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * Today's Scene (Stage 07 §17): the daily view inside Now Playing.
 * Day = Scene. Focus note, today's activities with honest outcomes,
 * quick add, and an end-of-scene reflection — one form, so focus and
 * reflection always save together. No streaks, no requirements — an
 * empty Scene is a fine Scene.
 */

export interface SceneCardProps {
  today: string;
  todayHeading: string;
  scene: DailyScene | null;
  todays: SeasonActivity[];
  milestones: Array<{ id: string; title: string; seasonId: string }>;
  seasons: Array<{ id: string; title: string }>;
  milestonesBySeason: Record<string, Array<{ id: string; title: string }>>;
  waitingByActivity: Record<string, { reason: string; involved: string | null; expectedFollowUp: string | null }>;
  latestOutcomes: Record<string, { outcome: string; note: string | null; achieved: string | null; remaining: string | null }>;
  allActivities: SeasonActivity[];
}

export function SceneCard({
  today,
  todayHeading,
  scene,
  todays,
  milestones,
  seasons,
  milestonesBySeason,
  waitingByActivity,
  latestOutcomes,
  allActivities,
}: SceneCardProps) {
  const router = useRouter();
  const [state, formAction] = useActionState<FormActionState, FormData>(saveSceneAction, idleState);
  const [addOpen, setAddOpen] = useState(false);

  useDialogSuccess(state, () => router.refresh());

  const hasActiveSeason = seasons.length > 0;

  return (
    <Card tone="featured" className="flex flex-col gap-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Today&rsquo;s Scene</p>
          <h2 className="mt-1 font-display text-h2 font-extrabold text-ink">{todayHeading}</h2>
        </div>
        {hasActiveSeason ? (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className={buttonStyles("primary", "md")}
          >
            <Plus size={17} strokeWidth={2} aria-hidden="true" />
            Add activity
          </button>
        ) : null}
      </div>

      <form action={formAction} className="flex flex-col gap-5" noValidate>
        {state.status === "success" ? (
          <Alert variant="success" title={state.title ?? "Scene saved"}>
            {state.message}
          </Alert>
        ) : null}
        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not saved"}>
            {state.message}
          </Alert>
        ) : null}

        <Field
          label="What matters today?"
          htmlFor="scene-focus"
          optional
          hint="One line is plenty. It's yours — nobody else sees it."
        >
          <textarea
            id="scene-focus"
            name="focus"
            defaultValue={scene?.focus ?? ""}
            maxLength={1000}
            rows={2}
            className="w-full resize-y rounded-input border border-border-strong bg-surface px-3.5 py-2.5 font-sans text-[0.9375rem] text-ink transition-[border-color,box-shadow] duration-(--duration-standard) ease-out-soft placeholder:text-ink-muted hover:border-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            placeholder="e.g. Keep moving on the licence — one lesson is enough."
          />
        </Field>

        <Field
          label="Scene reflection — end the day here"
          htmlFor="scene-reflection"
          optional
          hint="A short note for future-you. Two lines count."
        >
          <textarea
            id="scene-reflection"
            name="reflection"
            defaultValue={scene?.reflection ?? ""}
            maxLength={1000}
            rows={2}
            className="w-full resize-y rounded-input border border-border-strong bg-surface px-3.5 py-2.5 font-sans text-[0.9375rem] text-ink transition-[border-color,box-shadow] duration-(--duration-standard) ease-out-soft placeholder:text-ink-muted hover:border-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            placeholder="e.g. Did the practice questions even though I was tired."
          />
        </Field>

        <div>
          <SubmitButton variant="secondary" size="sm">
            <NotebookPen size={15} strokeWidth={2} aria-hidden="true" />
            Save Scene
          </SubmitButton>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-bold text-ink">
          {todays.length > 0 ? "On today's scene" : "Nothing scheduled for today"}
        </h3>
        {todays.length === 0 ? (
          <p className="text-sm leading-relaxed text-ink-secondary">
            {hasActiveSeason
              ? "A clear scene. Add one small activity if you want one — or simply enjoy the day."
              : "Start a Season and today's meaningful step will appear here."}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {todays.map((activity) => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                milestones={milestones.filter((m) => m.seasonId === activity.seasonId).map((m) => ({ id: m.id, title: m.title }))}
                today={today}
                waiting={waitingByActivity[activity.id]}
                latestOutcome={latestOutcomes[activity.id] ?? null}
                detourChildren={allActivities.filter((c) => c.parentActivityId === activity.id)}
              />
            ))}
          </div>
        )}
        <p className="text-xs text-ink-muted">
          Outcomes are recorded by you, honestly: Done, Couldn&apos;t, Done differently or Partial
          progress. Nothing is auto-completed, and nothing punishes you.
        </p>
      </div>

      {hasActiveSeason ? (
        <AddActivityDialog
          seasons={seasons}
          milestonesBySeason={milestonesBySeason}
          initialDueDate={today}
          open={addOpen}
          onClose={() => {
            setAddOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}
