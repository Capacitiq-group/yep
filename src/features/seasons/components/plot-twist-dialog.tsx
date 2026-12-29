"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Puzzle } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge } from "@/components/ui/badge";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import type { SeasonActivity } from "@/features/seasons/types";
import { plotTwistExamples } from "@/features/seasons/lifecycle";
import { recordPlotTwistAction } from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * Plot Twist (Stage 07 §19) — a two-step, user-approved adjustment
 * workflow. Step 1: explain what changed. Step 2: review the Season's
 * open activities and choose, per item, keep / postpone / drop. The
 * plan is NEVER rewritten automatically — only the confirmed
 * dispositions are applied on "Confirm the revised plan", and the
 * change is recorded (Plot Twist summary + per-item dispositions) in
 * the Season's history and the Timeline of Proof.
 */

export interface PlotTwistDialogProps {
  seasonId: string;
  activities: SeasonActivity[];
  open: boolean;
  onClose: () => void;
}

type Disposition = "keep" | "postpone" | "drop";

const DISPOSITION_COPY: Record<Disposition, { label: string; tone: "neutral" | "warning" | "danger"; help: string }> = {
  keep: { label: "Keep", tone: "neutral", help: "Stays exactly as it is." },
  postpone: { label: "Postpone", tone: "warning", help: "Clears its due date until you reschedule." },
  drop: { label: "Drop", tone: "danger", help: "Marked as dropped — the record stays honest." },
};

export function PlotTwistDialog({ seasonId, activities, open, onClose }: PlotTwistDialogProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(recordPlotTwistAction, idleState);
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [summary, setSummary] = useState("");
  const [dispositions, setDispositions] = useState<Map<string, Disposition>>(new Map());

  useDialogSuccess(state, () => {
    onClose();
    // Reset the workflow for next time.
    setStep(1);
    setSummary("");
    setDispositions(new Map());
    router.refresh();
  });

  const openActivities = activities.filter((a) => a.status === "todo" || a.status === "paused");

  const setDisposition = (activityId: string, action: Disposition) => {
    setDispositions((prev) => {
      const next = new Map(prev);
      next.set(activityId, action);
      return next;
    });
  };

  const counts = {
    keep: [...dispositions.values()].filter((d) => d === "keep").length,
    postpone: [...dispositions.values()].filter((d) => d === "postpone").length,
    drop: [...dispositions.values()].filter((d) => d === "drop").length,
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        onClose();
        setStep(1);
      }}
      title={step === 1 ? "Plot Twist — what changed?" : "Review the plan"}
      size="lg"
    >
      {step === 1 ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (summary.trim().length > 0) setStep(2);
          }}
          className="flex flex-col gap-5"
        >
          <p className="text-sm leading-relaxed text-ink-secondary">
            Life moved — the plan can move with it. Describe what changed; you&apos;ll review
            what to keep, postpone or drop next. Nothing is rewritten without your approval.
          </p>

          <Field
            label="What changed?"
            htmlFor="plot-twist-summary"
            error={state.fieldErrors?.summary}
          >
            <Textarea
              id="plot-twist-summary"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="e.g. My income dropped this month, so I need a slower pace."
            />
          </Field>

          <div className="flex flex-col gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Common twists</p>
            <div className="flex flex-wrap gap-2">
              {plotTwistExamples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setSummary((prev) => (prev.length > 0 ? `${prev} — ${example}` : example))}
                  className="rounded-pill border border-border bg-surface px-3 py-1.5 text-xs font-bold text-ink-secondary transition-colors duration-(--duration-standard) ease-out-soft hover:border-border-strong hover:bg-sky-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={summary.trim().length === 0}
              className={buttonStyles("primary", "md")}
            >
              Review the plan
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </form>
      ) : (
        <form action={formAction} className="flex flex-col gap-5" noValidate>
          <input type="hidden" name="seasonId" value={seasonId} />
          <input type="hidden" name="summary" value={summary} />
          <input
            type="hidden"
            name="dispositions"
            value={JSON.stringify(
              [...dispositions.entries()].map(([activityId, action]) => ({ activityId, action }))
            )}
          />

          {state.status === "error" ? (
            <Alert variant="error" title={state.title ?? "Not recorded"}>
              {state.message}
            </Alert>
          ) : null}

          <Alert variant="info" title="What changed">
            {summary}
          </Alert>

          {openActivities.length === 0 ? (
            <p className="text-sm leading-relaxed text-ink-secondary">
              This Season has no open activities to review — the change is recorded, and you can
              add fresh activities whenever you&apos;re ready.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-relaxed text-ink-secondary">
                For each open activity, choose what happens to it. Changing your mind here is
                normal — nothing is lost.
              </p>
              {openActivities.map((activity) => {
                const current = dispositions.get(activity.id) ?? "keep";
                return (
                  <div
                    key={activity.id}
                    className="rounded-lg border border-border bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 text-sm font-bold text-ink">{activity.title}</span>
                      <Badge variant={DISPOSITION_COPY[current].tone}>{DISPOSITION_COPY[current].label}</Badge>
                    </div>
                    <div role="radiogroup" aria-label={`Action for ${activity.title}`} className="mt-3 flex flex-wrap gap-2">
                      {(Object.keys(DISPOSITION_COPY) as Disposition[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={current === option}
                          onClick={() => setDisposition(activity.id, option)}
                          className={
                            "rounded-pill border px-3 py-1.5 text-xs font-bold transition-colors duration-(--duration-standard) ease-out-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas " +
                            (current === option
                              ? "border-accent-border bg-accent-soft text-accent-strong"
                              : "border-border bg-surface text-ink-secondary hover:border-border-strong")
                          }
                        >
                          {DISPOSITION_COPY[option].label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-ink-muted">{DISPOSITION_COPY[current].help}</p>
                  </div>
                );
              })}
              <p className="text-xs text-ink-secondary">
                {counts.keep} kept · {counts.postpone} postponed · {counts.drop} dropped
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 text-sm font-bold text-accent-strong hover:underline"
            >
              <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
              Back
            </button>
            <SubmitButton disabled={summary.trim().length === 0}>
              <Puzzle size={16} strokeWidth={2} aria-hidden="true" />
              Confirm the revised plan
            </SubmitButton>
          </div>
        </form>
      )}
    </Dialog>
  );
}
