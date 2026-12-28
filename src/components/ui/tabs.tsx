"use client";

import { useId, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Tabs — WAI-ARIA tablist with roving tabindex. Arrow keys move
 * between tabs (activating as they go), Home/End jump; panels are
 * labelled by their tab. Use for switching views of the same content,
 * never for wizard steps.
 */

export interface TabItem {
  id: string;
  label: string;
  /** Optional panel content. Panels can also be composed manually. */
  content?: ReactNode;
}

export function Tabs({
  items,
  className,
}: {
  items: TabItem[];
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const baseId = useId();
  const active = items[activeIndex];

  function onKeyDown(event: React.KeyboardEvent) {
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        setActiveIndex((current) => (current + 1) % items.length);
        break;
      case "ArrowLeft":
        event.preventDefault();
        setActiveIndex((current) => (current - 1 + items.length) % items.length);
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(items.length - 1);
        break;
    }
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={undefined}
        onKeyDown={onKeyDown}
        className="flex flex-wrap items-center gap-1 rounded-button border border-border bg-surface p-1"
      >
        {items.map((item, index) => {
          const selected = index === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "inline-flex h-9 select-none items-center rounded-md px-4 text-sm font-bold transition-colors duration-(--duration-fast) ease-out-soft",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                selected
                  ? "bg-accent-soft text-accent-strong"
                  : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {active ? (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${active.id}`}
          aria-labelledby={`${baseId}-tab-${active.id}`}
          tabIndex={0}
          className="mt-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          {active.content}
        </div>
      ) : null}
    </div>
  );
}
