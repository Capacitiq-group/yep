import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Foundation card — the rounded bento card used across the product.
 * `interactive` adds restrained hover feedback (no decorative motion).
 */

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export function Card({
  interactive = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-surface shadow-card",
        interactive &&
          "transition-[box-shadow,translate] duration-200 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift",
        className
      )}
      {...props}
    />
  );
}
