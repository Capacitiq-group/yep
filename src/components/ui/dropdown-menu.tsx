"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Dropdown menu — keyboard-complete, dependency-free menu built on the
 * WAI-ARIA menu pattern:
 *   - Trigger: button with aria-expanded/aria-haspopup; Enter/Space/
 *     ArrowDown opens and moves focus to the first item.
 *   - Items: ArrowUp/Down cycle, Home/End jump, Enter/Space activate,
 *     Escape closes and restores focus to the trigger, Tab closes.
 *   - Pointer: click outside closes; moving focus out closes.
 */

export interface DropdownMenuProps {
  /** The trigger content (usually a short label or icon). */
  label: ReactNode;
  /** Accessible name for the trigger if `label` is only an icon. */
  triggerAriaLabel?: string;
  items: Array<{
    id: string;
    label: string;
    onSelect: () => void;
    disabled?: boolean;
    /** Optional leading lucide icon, aria-hidden. */
    icon?: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden": boolean | "true" | "false" }>;
  }>;
  align?: "start" | "end";
  /** Which way the panel opens. Triggers near the viewport bottom (e.g. sidebar footer) need "up". */
  openDirection?: "down" | "up";
  triggerVariant?: "secondary" | "tertiary" | "outline";
  /** Extra classes for the trigger button (e.g. avatar-style triggers). */
  triggerClassName?: string;
  className?: string;
}

export function DropdownMenu({
  label,
  triggerAriaLabel,
  items,
  align = "start",
  openDirection = "down",
  triggerVariant = "secondary",
  triggerClassName,
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  // Close on pointer-down outside or focus moving out of the widget.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onFocusIn(event: FocusEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  function openMenu(initialIndex = 0) {
    setOpen(true);
    setFocusIndex(initialIndex);
    // Focus after the menu exists in the DOM.
    requestAnimationFrame(() => itemRefs.current[initialIndex]?.focus());
  }

  function closeMenu(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function onTriggerKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openMenu(0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openMenu(items.length - 1);
    }
  }

  function onItemKeyDown(event: React.KeyboardEvent) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setFocusIndex((current) => {
          const next = (current + 1) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
        break;
      case "ArrowUp":
        event.preventDefault();
        setFocusIndex((current) => {
          const next = (current - 1 + items.length) % items.length;
          itemRefs.current[next]?.focus();
          return next;
        });
        break;
      case "Home":
        event.preventDefault();
        setFocusIndex(0);
        itemRefs.current[0]?.focus();
        break;
      case "End":
        event.preventDefault();
        setFocusIndex(items.length - 1);
        itemRefs.current[items.length - 1]?.focus();
        break;
      case "Escape":
        event.preventDefault();
        closeMenu();
        break;
      case "Tab":
        // Let Tab leave naturally; just close.
        setOpen(false);
        break;
    }
  }

  const triggerStyles = {
    secondary:
      "inline-flex h-10 items-center gap-2 rounded-button border border-border-strong bg-surface px-4 text-sm font-bold text-ink transition-colors duration-(--duration-fast) hover:bg-surface-muted",
    tertiary:
      "inline-flex h-10 items-center gap-2 rounded-button px-4 text-sm font-bold text-accent-strong transition-colors duration-(--duration-fast) hover:bg-accent-soft",
    outline:
      "inline-flex h-10 items-center gap-2 rounded-button border border-border-strong bg-transparent px-4 text-sm font-bold text-accent-strong transition-colors duration-(--duration-fast) hover:bg-accent-soft",
  }[triggerVariant];

  return (
    <div ref={rootRef} className={cn("relative inline-block", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerAriaLabel}
        onClick={() => (open ? closeMenu(false) : openMenu(0))}
        onKeyDown={onTriggerKeyDown}
        className={cn(triggerStyles, triggerClassName)}
      >
        {label}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-activedescendant={undefined}
          className={cn(
            "absolute z-40 min-w-52 rounded-lg border border-border bg-surface-elevated p-1.5 shadow-dialog",
            openDirection === "up"
              ? "bottom-[calc(100%+0.375rem)]"
              : "top-[calc(100%+0.375rem)]",
            align === "end" ? "right-0" : "left-0"
          )}
        >
          {items.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                tabIndex={index === focusIndex ? 0 : -1}
                onClick={() => {
                  closeMenu(false);
                  item.onSelect();
                }}
                onKeyDown={onItemKeyDown}
                className={cn(
                  "flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-sm font-semibold text-ink transition-colors duration-(--duration-fast)",
                  "hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none",
                  "disabled:cursor-not-allowed disabled:opacity-45"
                )}
              >
                {Icon ? <Icon size={16} strokeWidth={2} aria-hidden /> : null}
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
