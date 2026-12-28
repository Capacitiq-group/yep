import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";
import { AlertTriangle } from "lucide-react";

/**
 * Empty and error states — honest, calm, action-oriented. Empty states
 * explain what will live here and offer the next step; error states
 * never claim data was lost and always offer a recovery action.
 */

export interface EmptyStateProps {
  /** Lucide icon component; rendered inside a quiet circle. */
  icon?: typeof AlertTriangle;
  title: string;
  body?: string;
  /** Primary next step (button or link). */
  action?: ReactNode;
  /** Secondary quieter action. */
  secondaryAction?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-12 text-center",
        className
      )}
    >
      {Icon ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-ink-secondary">
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
        </span>
      ) : null}
      <h3 className={cn("font-display text-h3 font-bold text-ink", Icon && "mt-4")}>
        {title}
      </h3>
      {body ? (
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-secondary">
          {body}
        </p>
      ) : null}
      {action || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  body: string;
  /** Recovery action as a rendered element (e.g. a client Button with
   *  onClick). Kept as a node so the component stays server-safe. */
  action?: ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Something interrupted the scene.",
  body,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-danger-soft bg-danger-soft px-6 py-10 text-center",
        className
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-danger bg-surface text-danger">
        <AlertTriangle size={22} strokeWidth={2} aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-display text-h3 font-bold text-ink">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-secondary">
        {body}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
