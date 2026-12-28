"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Toggle switch — a styled native checkbox, so form semantics stay
 * intact: the input keeps `name`, submits "on" when checked, and works
 * with keyboard (space) and assistive tech without custom scripting.
 * The switch renders with a text label beside it (colour is never the
 * only state signal — the thumb position and checked state are real).
 */

export interface SwitchProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children"> {
  label: ReactNode;
  hint?: string;
  error?: string;
  /** Visually hide the beside-label (label still announced via aria). */
  hideLabel?: boolean;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  function Switch({ label, hint, error, hideLabel, disabled, className, id, ...props }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;

    return (
      <div className={className}>
        <div className="flex items-start gap-3">
          {/* Track + thumb, driven by the checkbox state. */}
          <span className="relative inline-flex h-6 w-10 shrink-0">
            <input
              ref={ref}
              id={inputId}
              type="checkbox"
              role="switch"
              disabled={disabled}
              aria-describedby={cn(hintId, errorId).trim() || undefined}
              aria-invalid={Boolean(error) || undefined}
              className="peer sr-only"
              {...props}
            />
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 rounded-pill border transition-colors duration-(--duration-standard) ease-out-soft",
                "border-border-strong bg-surface-muted",
                "peer-checked:border-transparent peer-checked:bg-accent-strong",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                "peer-disabled:cursor-not-allowed peer-disabled:opacity-45"
              )}
            />
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute left-0.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-surface shadow-card",
                "transition-[translate] duration-(--duration-standard) ease-out-soft",
                "peer-checked:translate-x-4",
                "peer-disabled:opacity-45"
              )}
            />
          </span>

          <div className={cn("text-sm leading-relaxed", hideLabel && "sr-only")}>
            <label htmlFor={inputId} className="cursor-pointer font-semibold text-ink">
              {label}
            </label>
            {hint ? (
              <p id={hintId} className="mt-1 text-ink-secondary">
                {hint}
              </p>
            ) : null}
            {error ? (
              <p id={errorId} className="mt-1 font-bold text-danger" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    );
  }
);
