import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Metric card — one important number, presented with the brand's data
 * typography (Montserrat value, quiet Nunito label). Metrics come from
 * real records only; the component has no placeholder state because a
 * missing metric renders as an empty state, not a zero.
 */

export interface MetricCardProps {
  /** Small uppercase label, e.g. "Scenes this week". */
  label: string;
  /** The number or short value, e.g. "12". */
  value: ReactNode;
  /** Optional one-line context under the value. */
  hint?: ReactNode;
  /** Optional footer content (badges, trend indicators). */
  footer?: ReactNode;
  featured?: boolean;
  className?: string;
}

export function MetricCard({
  label,
  value,
  hint,
  footer,
  featured = false,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        "rounded-card border p-6 shadow-card",
        featured
          ? "border-accent-border bg-accent-soft"
          : "border-border bg-surface",
        className
      )}
    >
      <p className="data-label">{label}</p>
      <p className={cn("data-value mt-2", featured && "text-accent-strong")}>
        {value}
      </p>
      {hint ? (
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          {hint}
        </p>
      ) : null}
      {footer ? <div className="mt-4">{footer}</div> : null}
    </div>
  );
}
