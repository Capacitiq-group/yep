"use client";

import { useActionState, useMemo, useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { IconButton } from "@/components/ui/button";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { seasonCategories } from "@/features/seasons/types";
import type { SeasonCategoryId } from "@/features/seasons/types";
import {
  createSeasonFromScratchAction,
  createSeasonFromSelectionAction,
} from "@/server/seasons/actions";

/**
 * Season creation form (Stage 07 §10) — one component, two modes:
 *
 *  - "own":      Build my own. Milestones are optional and can be added
 *                now or later; nothing is required beyond a name.
 *  - "template": Start from a saved Stage 06 selection. The draft is
 *                prefilled from the personalised snapshot and every part
 *                stays editable; submitting creates a private Season —
 *                the shared template is never touched.
 *
 * A per-attempt submission key (generated once per mount) makes retries
 * and refreshes idempotent server-side.
 */

export interface SeasonDraftFormProps {
  mode: "own" | "template";
  today: string;
  selectionId?: string;
  initialValues?: {
    title: string;
    description: string;
    outcome: string;
    category: SeasonCategoryId;
    customCategory: string;
    startDate: string;
    targetDate: string;
    milestones: string[];
    activities: Array<{ title: string; milestone: string }>;
  };
}

interface MilestoneDraft {
  key: string;
  title: string;
}

interface ActivityDraft {
  key: string;
  title: string;
  milestone: string;
}

export function SeasonDraftForm({ mode, today, selectionId, initialValues }: SeasonDraftFormProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(
    mode === "template" ? createSeasonFromSelectionAction : createSeasonFromScratchAction,
    idleState
  );

  const [submissionKey] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`
  );

  const [category, setCategory] = useState<SeasonCategoryId>(initialValues?.category ?? "custom");
  const [startDate, setStartDate] = useState(initialValues?.startDate || today);
  const [milestones, setMilestones] = useState<MilestoneDraft[]>(
    (initialValues?.milestones ?? []).map((title, index) => ({ key: `m-${index}`, title }))
  );
  const [activities, setActivities] = useState<ActivityDraft[]>(
    (initialValues?.activities ?? []).map((activity, index) => ({
      key: `a-${index}`,
      title: activity.title,
      milestone: activity.milestone,
    }))
  );

  const categoryOptions = useMemo(
    () => seasonCategories.map((option) => ({ value: option.id, label: option.name })),
    []
  );

  const addMilestone = () => setMilestones((prev) => [...prev, { key: `m-${Date.now()}-${prev.length}`, title: "" }]);
  const removeMilestone = (key: string) => {
    setMilestones((prev) => prev.filter((m) => m.key !== key));
    setActivities((prev) => prev.map((a) => (a.milestone === key ? { ...a, milestone: "" } : a)));
  };
  const moveMilestone = (key: string, direction: "up" | "down") => {
    setMilestones((prev) => {
      const index = prev.findIndex((m) => m.key === key);
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapIndex < 0 || swapIndex >= prev.length) return prev;
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      next.splice(swapIndex, 0, removed);
      return next;
    });
  };

  const addActivity = () =>
    setActivities((prev) => [...prev, { key: `a-${Date.now()}-${prev.length}`, title: "", milestone: milestones[0]?.key ?? "" }]);
  const removeActivity = (key: string) => setActivities((prev) => prev.filter((a) => a.key !== key));
  const moveActivity = (key: string, direction: "up" | "down") => {
    setActivities((prev) => {
      const index = prev.findIndex((a) => a.key === key);
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapIndex < 0 || swapIndex >= prev.length) return prev;
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      next.splice(swapIndex, 0, removed);
      return next;
    });
  };

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="submissionKey" value={submissionKey} />
      {mode === "template" && selectionId ? (
        <input type="hidden" name="selectionId" value={selectionId} />
      ) : null}

      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not created"}>
          {state.message}
        </Alert>
      ) : null}

      <Card className="p-6 sm:p-8">
        <h2 className="font-display text-h3 font-bold text-ink">The essentials</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          A simple plan is a real plan. Everything here can change later —
          that&apos;s the whole point of Yep.
        </p>

        <div className="mt-6 flex flex-col gap-5">
          <Field
            label="What are you working towards?"
            htmlFor="season-title"
            error={fieldError("title")}
            hint="Name the direction, not the deadline. e.g. “Get my driving licence”, “Build my savings cushion”."
          >
            <Input
              id="season-title"
              name="title"
              defaultValue={initialValues?.title}
              required
              maxLength={160}
              placeholder="Your Season's name"
              invalid={Boolean(fieldError("title"))}
            />
          </Field>

          {mode === "own" ? (
            <Field
              label="Why does it matter?"
              htmlFor="season-description"
              optional
              error={fieldError("description")}
              hint="A sentence or two about what makes this worth your time."
            >
              <Textarea
                id="season-description"
                name="description"
                rows={3}
                defaultValue={initialValues?.description}
                maxLength={2000}
              />
            </Field>
          ) : null}

          <Field
            label="What would a successful outcome look like?"
            htmlFor="season-outcome"
            optional
            error={fieldError("outcome")}
            hint="Describe it so future-you knows it when you see it."
          >
            <Textarea
              id="season-outcome"
              name="outcome"
              rows={3}
              defaultValue={initialValues?.outcome}
              maxLength={2000}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Category" htmlFor="season-category" error={fieldError("category")}>
              <Select
                id="season-category"
                name="category"
                value={category}
                onChange={(event) => setCategory(event.target.value as SeasonCategoryId)}
              >
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            {category === "custom" ? (
              <Field label="Name your category" htmlFor="season-custom-category" error={fieldError("customCategory")}>
                <Input
                  id="season-custom-category"
                  name="customCategory"
                  defaultValue={initialValues?.customCategory}
                  maxLength={60}
                  placeholder="e.g. Family, Music, Health"
                />
              </Field>
            ) : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="When do you start?"
              htmlFor="season-start-date"
              error={fieldError("startDate")}
              hint="Defaults to today."
            >
              <DateInput
                id="season-start-date"
                name="startDate"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </Field>
            <Field
              label="Target date"
              htmlFor="season-target-date"
              optional
              error={fieldError("targetDate")}
              hint="Only if it helps you. Yep never polices a date — life changes, plans change."
            >
              <DateInput
                id="season-target-date"
                name="targetDate"
                defaultValue={initialValues?.targetDate}
                min={startDate || undefined}
              />
            </Field>
          </div>
        </div>
      </Card>

      <Card className="p-6 sm:p-8">
        <h2 className="font-display text-h3 font-bold text-ink">Milestones</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          The meaningful stages along the way. Entirely optional — add them
          now, or start simple and add detail later.
        </p>

        <input type="hidden" name="milestones" value="" />
        {milestones.map((milestone, index) => (
          <div key={milestone.key} className="mt-4 flex flex-col gap-2">
            <input type="hidden" name="milestones" value={milestone.title} />
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor={`milestone-${milestone.key}`} className="sr-only">
                  Milestone {index + 1}
                </label>
                <Input
                  id={`milestone-${milestone.key}`}
                  value={milestone.title}
                  onChange={(event) =>
                    setMilestones((prev) =>
                      prev.map((m) => (m.key === milestone.key ? { ...m, title: event.target.value } : m))
                    )
                  }
                  maxLength={200}
                  placeholder={`Milestone ${index + 1} — e.g. “Book the first lesson”`}
                />
              </div>
              <div className="flex shrink-0 gap-1 pt-0.5">
                <IconButton
                  aria-label={`Move milestone ${index + 1} up`}
                  size="sm"
                  variant="tertiary"
                  disabled={index === 0}
                  onClick={() => moveMilestone(milestone.key, "up")}
                >
                  <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
                </IconButton>
                <IconButton
                  aria-label={`Move milestone ${index + 1} down`}
                  size="sm"
                  variant="tertiary"
                  disabled={index === milestones.length - 1}
                  onClick={() => moveMilestone(milestone.key, "down")}
                >
                  <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
                </IconButton>
                <IconButton
                  aria-label={`Remove milestone ${index + 1}`}
                  size="sm"
                  variant="tertiary"
                  onClick={() => removeMilestone(milestone.key)}
                >
                  <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={addMilestone}
          className="mt-4 inline-flex items-center gap-2 rounded-button border border-border-strong bg-transparent px-4 py-2 text-sm font-bold text-accent-strong transition-colors duration-(--duration-standard) ease-out-soft hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          Add a milestone
        </button>
      </Card>

      {mode === "template" ? (
        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-h3 font-bold text-ink">Suggested activities</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
            From the template — edit freely, remove what doesn&apos;t fit,
            add your own later.
          </p>

          {activities.map((activity, index) => (
            <div key={activity.key} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-2">
              {/* The hidden pair resolves the milestone KEY to its current
                  TITLE at submit time, so renaming a milestone keeps the
                  activities attached. */}
              <input type="hidden" name="activityTitles" value={activity.title} />
              <input
                type="hidden"
                name="activityMilestones"
                value={milestones.find((m) => m.key === activity.milestone)?.title ?? ""}
              />
              <div className="min-w-0 flex-1">
                <label htmlFor={`activity-${activity.key}`} className="sr-only">
                  Activity {index + 1}
                </label>
                <Input
                  id={`activity-${activity.key}`}
                  value={activity.title}
                  onChange={(event) =>
                    setActivities((prev) =>
                      prev.map((a) => (a.key === activity.key ? { ...a, title: event.target.value } : a))
                    )
                  }
                  maxLength={200}
                  placeholder={`Activity ${index + 1}`}
                />
              </div>
              <div className="flex gap-2">
                <label htmlFor={`activity-milestone-${activity.key}`} className="sr-only">
                  Milestone for activity {index + 1}
                </label>
                <Select
                  id={`activity-milestone-${activity.key}`}
                  value={activity.milestone}
                  onChange={(event) =>
                    setActivities((prev) =>
                      prev.map((a) => (a.key === activity.key ? { ...a, milestone: event.target.value } : a))
                    )
                  }
                  className="sm:w-52"
                >
                  <option value="">No milestone</option>
                  {milestones.map((milestone, milestoneIndex) => (
                    <option key={milestone.key} value={milestone.key}>
                      {milestone.title || `Milestone ${milestoneIndex + 1}`}
                    </option>
                  ))}
                </Select>
                <div className="flex shrink-0 gap-1 pt-0.5">
                  <IconButton
                    aria-label={`Move activity ${index + 1} up`}
                    size="sm"
                    variant="tertiary"
                    disabled={index === 0}
                    onClick={() => moveActivity(activity.key, "up")}
                  >
                    <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    aria-label={`Move activity ${index + 1} down`}
                    size="sm"
                    variant="tertiary"
                    disabled={index === activities.length - 1}
                    onClick={() => moveActivity(activity.key, "down")}
                  >
                    <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    aria-label={`Remove activity ${index + 1}`}
                    size="sm"
                    variant="tertiary"
                    onClick={() => removeActivity(activity.key)}
                  >
                    <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                  </IconButton>
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addActivity}
            className="mt-4 inline-flex items-center gap-2 rounded-button border border-border-strong bg-transparent px-4 py-2 text-sm font-bold text-accent-strong transition-colors duration-(--duration-standard) ease-out-soft hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            Add an activity
          </button>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="lg">
          {mode === "template" ? "Start this Season" : "Start my Season"}
        </SubmitButton>
        <p className="text-sm text-ink-secondary">
          Your Season starts active immediately — you can pause or adjust it at any time.
        </p>
      </div>
    </form>
  );
}
