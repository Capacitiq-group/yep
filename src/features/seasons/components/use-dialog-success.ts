"use client";

import { useEffect, useRef } from "react";

import type { FormActionState } from "@/lib/auth/action-state";

/**
 * Close a dialog when its form action succeeds (Stage 07).
 *
 * Watches the FormActionState for an idle → success transition so the
 * owning dialog can close itself and let the caller refresh the page.
 * The previous status is tracked in a ref so a re-render with the same
 * success state (e.g. from router.refresh()) doesn't re-trigger.
 */
export function useDialogSuccess(
  state: FormActionState,
  onSuccess: () => void
): void {
  const previousStatus = useRef(state.status);

  useEffect(() => {
    if (state.status === "success" && previousStatus.current !== "success") {
      onSuccess();
    }
    previousStatus.current = state.status;
  }, [state, onSuccess]);
}
