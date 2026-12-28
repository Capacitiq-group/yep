"use client";

import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Form primitives for Yep — consistent with the Stage 01 design-token
 * system: rounded, warm, flat, generous spacing; full interaction
 * states (default, hover, focus-visible, disabled); 44px+ touch
 * targets; label/hint/error wiring via aria attributes.
 */

const controlBaseStyles =
  "w-full rounded-lg border bg-surface px-3.5 font-sans text-[0.9375rem] text-ink " +
  "placeholder:text-ink-tertiary/60 " +
  "transition-[border-color,box-shadow] duration-200 ease-out-soft " +
  "hover:border-border-strong " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas focus-visible:border-transparent " +
  "disabled:cursor-not-allowed disabled:opacity-45 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  function Input({ className, invalid, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(controlBaseStyles, "h-11", invalid && "border-danger", className)}
        aria-invalid={invalid || undefined}
        {...props}
      />
    );
  }
);

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ className, invalid, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(
            controlBaseStyles,
            "h-11 appearance-none pr-10",
            invalid && "border-danger",
            className
          )}
          aria-invalid={invalid || undefined}
          {...props}
        >
          {children}
        </select>
        {/* Chevron — flat, high contrast, pointer-events none */}
        <svg
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5.5 7.5 10 12l4.5-4.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }
);

export interface PasswordInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/**
 * Password input with show/hide toggle. The toggle is a real button
 * (keyboard accessible, aria-pressed state) — never a decorative icon.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, invalid, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    const buttonLabel = visible ? "Hide password" : "Show password";

    return (
      <div className="relative">
        <input
          ref={ref}
          type={visible ? "text" : "password"}
          className={cn(
            controlBaseStyles,
            "h-11 pr-24",
            invalid && "border-danger",
            className
          )}
          aria-invalid={invalid || undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-pressed={visible}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md px-2.5 py-1.5 text-sm font-bold text-accent-strong transition-colors duration-200 ease-out-soft hover:bg-accent-soft"
        >
          {buttonLabel}
        </button>
      </div>
    );
  }
);

export interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
  label: ReactNode;
  hint?: string;
  error?: string;
}

export function Checkbox({ label, hint, error, className, id, ...props }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input
          id={inputId}
          type="checkbox"
          aria-describedby={cn(hintId, errorId).trim() || undefined}
          aria-invalid={Boolean(error) || undefined}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-border-strong accent-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          {...props}
        />
        <div className="text-sm leading-relaxed">
          <label htmlFor={inputId} className="cursor-pointer font-semibold text-ink">
            {label}
          </label>
          {hint ? (
            <p id={hintId} className="mt-1 text-ink-secondary">
              {hint}
            </p>
          ) : null}
          {error ? (
            <p id={errorId} className="mt-1 font-semibold text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
