/**
 * Shared shape for server-action form state.
 *
 * Every auth/profile server action returns this shape instead of
 * throwing, so client forms can render field-level errors, general
 * alerts and success confirmations consistently.
 */

import { authFailureCopy, notConfiguredCopy } from "@/lib/auth/errors";

export interface FormActionState {
  status: "idle" | "success" | "error";
  /** General alert heading (error or success). */
  title?: string;
  /** General alert body (error or success). */
  message?: string;
  /** Per-field validation errors keyed by input name. */
  fieldErrors?: Record<string, string>;
  /** Flow-specific payload, e.g. verification instructions. */
  suggestVerification?: boolean;
  /** Flow-specific payload: the id of a created record (Stage 07). */
  selectionId?: string;
  /** Epoch ms when the state was produced — re-arms UI transitions. */
  at?: number;
}

export const idleState: FormActionState = { status: "idle" };

export function successState(
  title: string,
  message?: string,
  extra?: Partial<FormActionState>
): FormActionState {
  return { status: "success", title, message, at: Date.now(), ...extra };
}

export function errorState(
  title: string,
  message: string,
  extra?: Partial<FormActionState>
): FormActionState {
  return { status: "error", title, message, at: Date.now(), ...extra };
}

/** Map a thrown error (Supabase AuthApiError, TypeError, …) to state. */
export function errorStateFrom(error: unknown): FormActionState {
  const copy = authFailureCopy(error);
  return errorState(copy.title, copy.message, {
    suggestVerification: copy.suggestVerification,
  });
}

export const notConfiguredState = (): FormActionState =>
  errorState(notConfiguredCopy.title, notConfiguredCopy.message);
