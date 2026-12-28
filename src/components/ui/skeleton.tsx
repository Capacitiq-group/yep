import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Skeleton loaders — quiet placeholder blocks for content that is
 * streaming in. Wrap the area in `aria-busy="true"` and give the
 * container an sr-only explanation; skeletons themselves are hidden
 * from assistive tech so screen readers don't hear empty boxes.
 */

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-surface-muted", className)}
      {...props}
    />
  );
}

/** A few stacked text-like lines (last one shorter, like real copy). */
export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className={cn("h-4", index === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}
