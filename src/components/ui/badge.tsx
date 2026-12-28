import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Foundation badge — strong, readable chips for eyebrows and meta
 * labels. The design direction explicitly prohibits washed-out pale
 * eyebrow labels, so badges always pair a solid soft background with a
 * high-contrast foreground.
 */

export type BadgeVariant =
  | "neutral"
  | "accent"
  | "positive"
  | "warning"
  | "danger"
  | "info"
  | "outline";

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "border border-border bg-surface text-ink-secondary",
  accent: "bg-accent-soft text-accent-strong",
  positive: "bg-positive-soft text-positive",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  outline: "border border-border-strong bg-transparent text-ink-secondary",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill px-3 py-1",
        "text-xs font-bold uppercase tracking-wider",
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
}
