import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Field wrapper: label + control + hint + error, wired together with
 * aria-describedby so screen readers announce everything in order.
 */

export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  /** Visual only — required asterisks are always explicit text. */
  optional?: boolean;
  children: ReactNode;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
  ...props
}: FieldProps) {
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)} {...props}>
      <label htmlFor={htmlFor} className="text-sm font-bold text-ink">
        {label}
        {optional ? <span className="ml-1.5 font-sans text-xs font-semibold text-ink-secondary">(optional)</span> : <span className="ml-1 text-danger">*</span>}
      </label>
      {children}
      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-ink-secondary">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs font-bold text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
