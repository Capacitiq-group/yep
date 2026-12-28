"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Radio group — native radio inputs inside a fieldset, so keyboard
 * navigation (arrows, space) and screen-reader grouping come free.
 * The visual dot is painted by the checked state; focus is shown by a
 * ring on the control wrapper.
 */

export interface RadioGroupProps extends React.FieldsetHTMLAttributes<HTMLFieldSetElement> {
  /** Group heading announced to screen readers and shown when provided. */
  legend?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export const RadioGroup = forwardRef<HTMLFieldSetElement, RadioGroupProps>(
  function RadioGroup({ legend, hint, error, children, className, id, ...props }, ref) {
    const autoId = useId();
    const groupId = id ?? autoId;
    const hintId = hint ? `${groupId}-hint` : undefined;
    const errorId = error ? `${groupId}-error` : undefined;

    return (
      <fieldset
        ref={ref}
        className={cn("flex flex-col gap-2.5", className)}
        aria-describedby={cn(hintId, errorId).trim() || undefined}
        aria-invalid={Boolean(error) || undefined}
        {...props}
      >
        {legend ? (
          <legend className="text-sm font-bold text-ink">{legend}</legend>
        ) : null}
        {hint ? (
          <p id={hintId} className="text-xs leading-relaxed text-ink-secondary">
            {hint}
          </p>
        ) : null}
        {children}
        {error ? (
          <p id={errorId} className="text-xs font-bold text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </fieldset>
    );
  }
);

export interface RadioOptionProps extends InputHTMLAttributes<HTMLInputElement> {
  label: ReactNode;
  description?: string;
}

export const RadioOption = forwardRef<HTMLInputElement, RadioOptionProps>(
  function RadioOption({ label, description, disabled, className, id, ...props }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;

    return (
      <div className={cn("flex items-start gap-3", className)}>
        <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0">
          <input
            ref={ref}
            id={inputId}
            type="radio"
            disabled={disabled}
            className="peer sr-only"
            {...props}
          />
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0 rounded-full border transition-colors duration-(--duration-fast) ease-out-soft",
              "border-border-strong bg-surface",
              "peer-checked:border-[1.5px] peer-checked:border-accent-strong",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
              "peer-disabled:cursor-not-allowed peer-disabled:opacity-45"
            )}
          />
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-strong",
              "opacity-0 transition-opacity duration-(--duration-fast) ease-out-soft",
              "peer-checked:opacity-100"
            )}
          />
        </span>
        <div className="text-sm leading-relaxed">
          <label
            htmlFor={inputId}
            className={cn(
              "cursor-pointer font-semibold text-ink",
              disabled && "cursor-not-allowed opacity-45"
            )}
          >
            {label}
          </label>
          {description ? (
            <p className="mt-0.5 text-ink-secondary">{description}</p>
          ) : null}
        </div>
      </div>
    );
  }
);
