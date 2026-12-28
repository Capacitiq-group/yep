import { cn } from "@/lib/utils/cn";

/**
 * Progress primitives — deterministic, honest measures of real work.
 * Values come from user activity; the components never estimate.
 */

export interface ProgressBarProps {
  /** Completion 0–max. Out-of-range values are clamped. */
  value: number;
  max?: number;
  /** Accessible name, e.g. "Season progress". Required. */
  label: string;
  /** Optional visible label row (label left, fraction right). */
  showValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = false,
  size = "md",
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);

  return (
    <div className={className}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={`${percent}%`}
      >
        {showValue ? (
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="data-label">{label}</span>
            <span className="text-sm font-bold text-ink-secondary">{percent}%</span>
          </div>
        ) : null}
        <div
          aria-hidden="true"
          className={cn(
            "w-full overflow-hidden rounded-pill bg-surface-muted",
            size === "sm" ? "h-1.5" : "h-2.5"
          )}
        >
          <div
            className="h-full rounded-pill bg-accent-strong transition-[width] duration-(--duration-slow) ease-out-soft"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      {showValue ? null : <span className="sr-only">{`${label}: ${percent}%`}</span>}
    </div>
  );
}

export interface ProgressRingProps {
  /** Completion 0–max. Out-of-range values are clamped. */
  value: number;
  max?: number;
  /** Accessible name, e.g. "Weekly scenes completed". Required. */
  label: string;
  size?: "sm" | "md" | "lg";
  /** Show the percentage in the centre (Montserrat data value). */
  showValue?: boolean;
  className?: string;
}

const ringSizes = {
  sm: { box: 40, stroke: 4 },
  md: { box: 64, stroke: 6 },
  lg: { box: 96, stroke: 8 },
} as const;

export function ProgressRing({
  value,
  max = 100,
  label,
  size = "md",
  showValue = false,
  className,
}: ProgressRingProps) {
  const { box, stroke } = ringSizes[size];
  const radius = (box - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);
  const offset = circumference * (1 - clamped / safeMax);

  return (
    <span
      role="img"
      aria-label={`${label}: ${percent}%`}
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: box, height: box }}
    >
      <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
        <circle
          cx={box / 2}
          cy={box / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={box / 2}
          cy={box / 2}
          r={radius}
          fill="none"
          stroke="var(--accent-strong)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${box / 2} ${box / 2})`}
          className="transition-[stroke-dashoffset] duration-(--duration-slow) ease-out-soft"
        />
      </svg>
      {showValue ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-0 flex items-center justify-center font-display font-extrabold tabular-nums text-ink",
            size === "sm" ? "text-xs" : size === "md" ? "text-sm" : "text-lg"
          )}
        >
          {percent}%
        </span>
      ) : null}
    </span>
  );
}
