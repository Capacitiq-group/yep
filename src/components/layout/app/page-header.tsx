import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Shared page header for application destinations: one consistent h1,
 * an optional supporting line and an optional contextual action.
 * Titles and subtitles come from src/config/navigation.ts so every
 * destination reads the same way across the shell.
 */
export interface PageHeaderProps {
  title: string;
  description?: string;
  /** Contextual action(s) for this page, right-aligned on desktop. */
  action?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  action,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-4",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-h2 font-extrabold tracking-tight text-ink">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-xl text-ink-secondary">{description}</p>
        ) : null}
      </div>
      {action ? (
        <div className="flex shrink-0 items-center gap-3">{action}</div>
      ) : null}
    </div>
  );
}
