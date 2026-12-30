"use client";

import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { idleState } from "@/lib/auth/action-state";
import { deleteAccountAction } from "@/server/auth/account-actions";
import { ACCOUNT_DELETE_CONFIRMATION } from "@/lib/account-constants";

/**
 * Account deletion control (Myself → Account). Deletion is real and
 * irreversible: it removes the auth account and, through database
 * cascades, the profile, preferences, favourites, personalised
 * template copies, Seasons and history. The typed phrase is the
 * moment of deliberate intent; the server re-validates it.
 */
export function DeleteAccountControl({ email }: { email: string | null }) {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [state, formAction] = useActionState(deleteAccountAction, idleState);

  const phraseMatches =
    phrase.trim().toLowerCase() === ACCOUNT_DELETE_CONFIRMATION;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-ink-secondary">
        Deleting your account removes everything tied to it — your profile,
        preferences, favourites, personalised template copies, Seasons and
        history. This cannot be undone and there is no grace period, so Yep
        asks for the typed phrase below before anything happens.
      </p>
      <div>
        <Button
          variant="danger"
          size="md"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          Delete my account
        </Button>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete your account?"
        size="sm"
        footer={
          <Button variant="secondary" size="md" onClick={() => setOpen(false)}>
            Keep my account
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-ink-secondary">
            This permanently deletes the account{" "}
            <span className="font-bold text-ink">{email ?? "(your email)"}</span>{" "}
            and everything stored on it. Nothing is kept for recovery.
          </p>
          {state.status === "error" ? (
            <Alert variant="error" title={state.title ?? "Account not deleted"}>
              {state.message}
            </Alert>
          ) : null}
          <form action={formAction} className="flex flex-col gap-4">
            <Field
              label={`Type “${ACCOUNT_DELETE_CONFIRMATION}” to confirm`}
              htmlFor="delete-confirmation"
            >
              <Input
                id="delete-confirmation"
                name="confirmation"
                type="text"
                autoComplete="off"
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                placeholder={ACCOUNT_DELETE_CONFIRMATION}
                spellCheck={false}
              />
            </Field>
            <SubmitButton
              variant="danger"
              size="md"
              className="min-w-56"
              disabled={!phraseMatches}
            >
              Delete my account forever
            </SubmitButton>
          </form>
        </div>
      </Dialog>
    </div>
  );
}
