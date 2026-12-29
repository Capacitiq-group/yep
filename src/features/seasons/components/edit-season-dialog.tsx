"use client";

import { useActionState, useId } from "react";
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
import { seasonCategories } from "@/features/seasons/types";
import type { Season } from "@/features/seasons/types";
import { updateSeasonDetailsAction } from "@/server/seasons/actions";
import { useDialogSuccess } from "@/features/seasons/components/use-dialog-success";

/**
 * Edit a Season's details (§14): rename, re-describe, change the
 * outcome, recategorise, and adjust dates. Every field is optional to
 * the plan — flexible planning is the product.
 */
export interface EditSeasonDialogProps {
  season: Season;
  open: boolean;
  onClose: () => void;
}

export function EditSeasonDialog({ season, open, onClose }: EditSeasonDialogProps) {
  const [state, formAction] = useActionState<FormActionState, FormData>(
    updateSeasonDetailsAction,
    idleState
  );
  const router = useRouter();
  const customId = useId();

  useDialogSuccess(state, () => {
    onClose();
    router.refresh();
  });

  const fieldError = (name: string) => state.fieldErrors?.[name];

  return (
    <Dialog open={open} onClose={onClose} title="Edit Season details" size="lg">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <input type="hidden" name="seasonId" value={season.id} />

        {state.status === "error" ? (
          <Alert variant="error" title={state.title ?? "Not saved"}>
            {state.message}
          </Alert>
        ) : null}

        <Field label="Name" htmlFor="edit-season-title" error={fieldError("title")}>
          <Input
            id="edit-season-title"
            name="title"
            defaultValue={season.title}
            required
            maxLength={160}
            invalid={Boolean(fieldError("title"))}
          />
        </Field>

        <Field
          label="Why it matters"
          htmlFor="edit-season-description"
          optional
          error={fieldError("description")}
        >
          <Textarea
            id="edit-season-description"
            name="description"
            rows={2}
            defaultValue={season.description ?? ""}
            maxLength={2000}
          />
        </Field>

        <Field
          label="What a successful outcome looks like"
          htmlFor="edit-season-outcome"
          optional
          error={fieldError("outcome")}
        >
          <Textarea
            id="edit-season-outcome"
            name="outcome"
            rows={2}
            defaultValue={season.outcome ?? ""}
            maxLength={2000}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category" htmlFor={`edit-season-category-${customId}`} error={fieldError("category")}>
            <Select
              id={`edit-season-category-${customId}`}
              name="category"
              defaultValue={season.category}
            >
              {seasonCategories.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Custom category name"
            htmlFor="edit-season-custom"
            optional
            hint="Used when the category is set to Custom."
            error={fieldError("customCategory")}
          >
            <Input
              id="edit-season-custom"
              name="customCategory"
              defaultValue={season.customCategory ?? ""}
              maxLength={60}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Start date" htmlFor="edit-season-start" error={fieldError("startDate")}>
            <DateInput
              id="edit-season-start"
              name="startDate"
              defaultValue={season.startDate}
              required
            />
          </Field>
          <Field
            label="Target date"
            htmlFor="edit-season-target"
            optional
            hint="Never policed."
            error={fieldError("targetDate")}
          >
            <DateInput id="edit-season-target" name="targetDate" defaultValue={season.targetDate ?? ""} />
          </Field>
          <Field
            label="Review date"
            htmlFor="edit-season-review"
            optional
            hint="A gentle check-in you choose."
            error={fieldError("reviewDate")}
          >
            <DateInput id="edit-season-review" name="reviewDate" defaultValue={season.reviewDate ?? ""} />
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
