"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";

import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { X } from "lucide-react";

/**
 * Dialog — wraps the native <dialog> element: Escape to close, focus
 * trapping and background-inert behaviour come from the platform, so
 * the interaction contract is consistent and accessible by default.
 *
 * - Escape closes; the close (X) button is always available.
 * - Focus moves into the panel on open and returns to the trigger on
 *   close automatically (native behaviour).
 * - Labelled by the title, described by the body.
 * - Destructive intents use ConfirmDialog — destructive actions always
 *   request confirmation before they run.
 */

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Optional trailing footer (actions). */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}

const sizeStyles = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
} as const;

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // The native "cancel" event fires on Escape; route it through onClose
  // so the owning component stays the single source of truth.
  const handleCancel = (event: React.SyntheticEvent) => {
    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={ref}
      onCancel={handleCancel}
      onClose={onClose}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className={cn(
        "w-[calc(100vw-2rem)] rounded-card border border-border bg-surface-elevated p-6 shadow-dialog sm:p-8",
        sizeStyles[size],
        "open:fixed open:top-1/2 open:left-1/2 open:-translate-x-1/2 open:-translate-y-1/2",
        "motion-safe:transition-[opacity,transform] duration-(--duration-fast) ease-out-soft"
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="font-display text-h2 font-extrabold text-ink">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="-m-2 shrink-0 rounded-md p-2 text-ink-secondary transition-colors duration-(--duration-fast) hover:bg-surface-muted hover:text-ink"
        >
          <X size={18} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
      <div id={bodyId} className="mt-3 text-[0.9375rem] leading-relaxed text-ink-secondary">
        {children}
      </div>
      {footer ? (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-divider pt-5">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  /** Close without acting (also used by Escape and the X button). */
  onCancel: () => void;
  /** The confirmed action. The dialog does not auto-close; the owner
   *  closes it when the action settles, so a pending state is honest. */
  onConfirm: () => void;
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive confirms render the danger button (default). */
  destructive?: boolean;
  /** Pending state while the confirmed action runs. */
  loading?: boolean;
}

/**
 * Confirmation for destructive or hard-to-reverse actions. The confirm
 * button is the only path to onConfirm — nothing fires on open.
 */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = true,
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className={buttonStyles("secondary", "md")}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            aria-busy={loading || undefined}
            className={buttonStyles(destructive ? "danger" : "primary", "md")}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p>{body}</p>
    </Dialog>
  );
}
