"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Tooltip — a small text bubble for clarification, never for essential
 * information (important text is always visible; icons do not replace
 * labels). Appears on hover and keyboard focus, hides on Escape, and
 * is associated via aria-describedby.
 */

export interface TooltipProps {
  /** The text shown in the bubble. */
  content: string;
  children: ReactNode;
  /** Show above (default) or below the trigger. */
  placement?: "top" | "bottom";
  className?: string;
}

export function Tooltip({
  content,
  children,
  placement = "top",
  className,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  function show() {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setVisible(true), 250);
  }

  function hide() {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    setVisible(false);
  }

  return (
    <span
      className={cn("relative inline-flex", className)}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocusCapture={show}
      onBlurCapture={hide}
      onKeyDown={(event) => {
        if (event.key === "Escape") hide();
      }}
    >
      <span
        aria-describedby={visible ? id : undefined}
        className="inline-flex"
      >
        {children}
      </span>
      {visible ? (
        <span
          role="tooltip"
          id={id}
          className={cn(
            "pointer-events-none absolute left-1/2 z-40 w-max max-w-56 -translate-x-1/2 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold leading-relaxed text-ink shadow-lift",
            placement === "top"
              ? "bottom-[calc(100%+0.375rem)]"
              : "top-[calc(100%+0.375rem)]"
          )}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
