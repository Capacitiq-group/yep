import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Divider — a quiet separator using the divider token (softer than
 * borders, which delineate cards). Vertical dividers stretch to the
 * tallest sibling in a flex row.
 */

export function Divider({
  className,
  ...props
}: HTMLAttributes<HTMLHRElement>) {
  return (
    <hr
      className={cn("border-0 border-t border-divider", className)}
      {...props}
    />
  );
}

export function DividerVertical({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      className={cn("hidden w-px self-stretch bg-divider sm:block", className)}
      {...props}
    />
  );
}
