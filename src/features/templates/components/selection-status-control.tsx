"use client";

import { useState, useTransition } from "react";

import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { setTemplateSelectionStatusAction } from "@/server/templates/actions";

/**
 * Dismiss / restore control for a personalised copy. Dismissing moves
 * a copy out of the Season-creation handoff without deleting anything;
 * restoring brings it back. Converted copies refuse both (the Season
 * engine owns their lifecycle) — the server action returns an honest
 * error, which is surfaced here instead of being swallowed.
 */
export function SelectionStatusControl({
  selectionId,
  status,
}: {
  selectionId: string;
  status: "selected" | "dismissed" | "converted";
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (status === "converted") {
    return null; // Nothing reversible to offer — the Season owns it now.
  }

  const dismissed = status === "dismissed";

  const run = (next: "selected" | "dismissed") => {
    setError(null);
    startTransition(async () => {
      const result = await setTemplateSelectionStatusAction(selectionId, next);
      if (!result.ok) {
        setError(result.error ?? "Something went wrong — try again in a moment.");
      }
    });
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(dismissed ? "selected" : "dismissed")}
        className={buttonStyles(dismissed ? "secondary" : "outline", "sm")}
      >
        {dismissed ? "Restore" : "Dismiss"}
      </button>
      {error ? (
        <Alert variant="error" title="Not updated">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}
