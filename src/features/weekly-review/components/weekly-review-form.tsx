"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { saveWeeklyReviewAction } from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * The reflection part of the Weekly Episode Review (Stage 07 §22).
 * The page supplies the honest record-derived stats; this form holds
 * ONLY the user's own words — what they learned and where they want to
 * focus next. Nothing is auto-written for them.
 */
export interface WeeklyReviewFormProps {
  weekStart: string;
  learned: string | null;
  focusNext: string | null;
}

export function WeeklyReviewForm({ weekStart, learned, focusNext }: WeeklyReviewFormProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(saveWeeklyReviewAction, idleState);
  const router = useRouter();

  useDialogSuccess(state, () => router.refresh());

  return (
    <Card className="flex flex-col gap-5 p-6 sm:p-8">
      <div>
        <h2 className="font-display text-h3 font-bold text-ink">Your reflections</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          The record above is what happened. These two questions are what it meant — in your words
          only. An empty week deserves a calm sentence, not a blank stare.
        </p>
      </div>

      {state.status === "success" ? (
        <Alert variant="success" title={state.title ?? "Episode saved"}>
          {state.message}
        </Alert>
      ) : null}
      {state.status === "error" ? (
        <Alert variant="error" title={state.title ?? "Not saved"}>
          {state.message}
        </Alert>
      ) : null}

      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="weekStart" value={weekStart} />
        <Field label="What did you learn this week?" htmlFor="review-learned" optional>
          <Textarea
            id="review-learned"
            name="learned"
            rows={3}
            defaultValue={learned ?? ""}
            maxLength={2000}
            placeholder="About the work, about the pace, about yourself."
          />
        </Field>
        <Field
          label="What do you want to focus on next week?"
          htmlFor="review-focus"
          optional
          hint="One small, honest focus beats five ambitious ones."
        >
          <Textarea
            id="review-focus"
            name="focusNext"
            rows={2}
            defaultValue={focusNext ?? ""}
            maxLength={2000}
          />
        </Field>
        <div>
          <SubmitButton>Save this Episode</SubmitButton>
        </div>
      </form>
    </Card>
  );
}

