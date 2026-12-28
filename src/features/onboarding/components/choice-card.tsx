"use client";

import { useId } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Selectable choice card — the onboarding selection control.
 *
 * A real radio/checkbox input, visually hidden, wrapped in a label
 * that paints the card. Keyboard users tab between inputs and get a
 * visible focus ring on the card; screen readers announce a standard
 * group of labelled controls (no ARIA wizardry, native semantics).
 */

export interface ChoiceCardProps {
  kind: "radio" | "checkbox";
  name: string;
  value: string;
  label: string;
  description?: string;
  defaultChecked?: boolean;
  required?: boolean;
  className?: string;
}

export function ChoiceCard({
  kind,
  name,
  value,
  label,
  description,
  defaultChecked,
  required,
  className,
}: ChoiceCardProps) {
  const autoId = useId();
  const inputId = `${autoId}-input`;
  const descriptionId = description ? `${inputId}-description` : undefined;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "group relative flex cursor-pointer items-start gap-3 rounded-card border bg-surface p-4 sm:p-5",
        "transition-[border-color,background-color,box-shadow] duration-(--duration-standard) ease-out-soft",
        "border-border shadow-card",
        "hover:border-border-strong",
        "has-[:checked]:border-accent-strong has-[:checked]:bg-accent-soft",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        className
      )}
    >
      <input
        id={inputId}
        type={kind}
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        required={required}
        aria-describedby={descriptionId}
        className="sr-only"
      />
      {/* Marker: dot for radios, square tick for checkboxes. */}
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface transition-colors duration-(--duration-fast) ease-out-soft group-has-[:checked]:border-accent-strong"
      >
        {kind === "radio" ? (
          <span className="h-2 w-2 rounded-full bg-accent-strong opacity-0 transition-opacity duration-(--duration-fast) ease-out-soft group-has-[:checked]:opacity-100" />
        ) : (
          <svg
            viewBox="0 0 16 16"
            className="h-3 w-3 text-accent-strong opacity-0 transition-opacity duration-(--duration-fast) ease-out-soft group-has-[:checked]:opacity-100"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 8.5 6 12l7.5-8" />
          </svg>
        )}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold leading-snug text-ink">
          {label}
        </span>
        {description ? (
          <span
            id={descriptionId}
            className="mt-1 block text-sm leading-relaxed text-ink-secondary"
          >
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/**
 * Group wrapper for choice cards: real fieldset/legend semantics with
 * hint and error wiring, mirroring the RadioGroup primitive API.
 */
export interface ChoiceGroupProps
  extends React.FieldsetHTMLAttributes<HTMLFieldSetElement> {
  legend?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

export function ChoiceGroup({
  legend,
  hint,
  error,
  children,
  className,
  id,
  ...props
}: ChoiceGroupProps) {
  const autoId = useId();
  const groupId = id ?? autoId;
  const hintId = hint ? `${groupId}-hint` : undefined;
  const errorId = error ? `${groupId}-error` : undefined;

  return (
    <fieldset
      className={cn("flex flex-col gap-3", className)}
      aria-describedby={
        [hintId, errorId].filter(Boolean).join(" ") || undefined
      }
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
