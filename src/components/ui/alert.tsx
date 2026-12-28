import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Inline alert for form-level outcomes: error, success and info.
 * role="alert" so state changes are announced; flat accent surfaces,
 * no gradients, no icons-for-decoration.
 */

export type AlertVariant = "error" | "success" | "warning" | "info";

const variantStyles: Record<AlertVariant, string> = {
  error: "border-danger bg-danger-soft text-ink",
  success: "border-positive bg-positive-soft text-ink",
  warning: "border-warning bg-warning-soft text-ink",
  info: "border-border-strong bg-surface-muted text-ink",
};

const titleStyles: Record<AlertVariant, string> = {
  error: "text-danger",
  success: "text-positive",
  warning: "text-warning",
  info: "text-ink",
};

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title: string;
  children?: ReactNode;
}

export function Alert({
  variant = "info",
  title,
  children,
  className,
  ...props
}: AlertProps) {
  return (
    <div
      role={variant === "error" || variant === "warning" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-4 py-3.5",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      <p className={cn("text-sm font-bold", titleStyles[variant])}>{title}</p>
      {children ? (
        <div className="mt-1 text-sm leading-relaxed text-ink-secondary">
          {children}
        </div>
      ) : null}
    </div>
  );
}
