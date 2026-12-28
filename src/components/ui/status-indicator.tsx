import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Status indicator — a coloured dot PLUS a text label, so status is
 * never communicated by colour alone. Use for live states: active,
 * waiting, blocked, failed, draft…
 */

export type StatusVariant = "positive" | "warning" | "danger" | "info" | "neutral";

const dotStyles: Record<StatusVariant, string> = {
  positive: "bg-positive",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-ink-muted",
};

const labelStyles: Record<StatusVariant, string> = {
  positive: "text-positive",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
  neutral: "text-ink-secondary",
};

export interface StatusIndicatorProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: StatusVariant;
  children: React.ReactNode;
}

export function StatusIndicator({
  variant = "neutral",
  children,
  className,
  ...props
}: StatusIndicatorProps) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm font-semibold", className)} {...props}>
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", dotStyles[variant])} />
      <span className={cn("font-bold", labelStyles[variant])}>{children}</span>
    </span>
  );
}
