import { cn } from "@/lib/utils/cn";

/**
 * Card — the rounded bento container used across the product.
 *
 * Tones:
 *   default  — standard surface card.
 *   featured — accent-tinted card for primary emphasis; used sparingly
 *              (one per view, for the most important content).
 *   quiet    — muted background for supporting information that must
 *              not compete with primary content.
 *
 * `interactive` adds restrained hover feedback for clickable cards
 * (pair it with a real link/button inside; never a click handler on
 * the div alone).
 *
 * Compose content with CardBody/CardHeader/CardFooter so padding and
 * rhythm stay consistent, or apply explicit padding classes when the
 * card is a bare container.
 */

export type CardTone = "default" | "featured" | "quiet";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  tone?: CardTone;
}

const toneStyles: Record<CardTone, string> = {
  default: "border-border bg-surface",
  featured: "border-accent-border bg-accent-soft",
  quiet: "border-border bg-surface-muted",
};

export function Card({
  interactive = false,
  tone = "default",
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card border shadow-card",
        toneStyles[tone],
        interactive &&
          "transition-[box-shadow,translate] duration-(--duration-standard) ease-out-soft hover:-translate-y-0.5 hover:shadow-lift",
        className
      )}
      {...props}
    />
  );
}

/** Standard inner padding: generous on all breakpoints. */
export function CardBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6 sm:p-8", className)} {...props} />;
}

/** Card heading row: title + optional meta/action on one baseline. */
export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 p-6 pb-0 sm:p-8 sm:pb-0",
        className
      )}
    >
      <div className="min-w-0">
        <h3 className="font-display text-h3 font-bold text-ink">{title}</h3>
        {description ? (
          <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 border-t border-divider px-6 py-4 sm:px-8",
        className
      )}
      {...props}
    />
  );
}
