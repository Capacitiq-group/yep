import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";

/**
 * Shared wizard navigation row: Back on the left, the step's forward
 * action on the right. Presentational only — each step passes its own
 * forward control (a SubmitButton inside the form, or a Link on the
 * welcome step), so nesting stays valid and the pending state stays
 * honest.
 */
export function StepNav({
  backHref,
  children,
  className,
}: {
  /** Previous step (exists for every step except the welcome). */
  backHref?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col-reverse gap-3 sm:flex-row sm:items-center ${
        backHref ? "sm:justify-between" : "sm:justify-end"
      } ${className ?? ""}`}
    >
      {backHref ? (
        <Link href={backHref} className={buttonStyles("secondary", "lg")}>
          Back
        </Link>
      ) : null}
      {children}
    </div>
  );
}
