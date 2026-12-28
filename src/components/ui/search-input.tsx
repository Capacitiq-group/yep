"use client";

import { forwardRef, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode } from "react";

import { controlStyles } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { Search, X } from "lucide-react";

/**
 * Search input with leading icon and optional clear button. The icon
 * is decorative (the field's own label describes it); the clear button
 * is a real, keyboard-reachable control.
 */

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Renders the danger border + aria-invalid, like every control. */
  invalid?: boolean;
  /** Controlled clear handler — renders the clear button when provided. */
  onClear?: () => void;
  /** Rendered after the field, e.g. a submit button. */
  action?: ReactNode;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(
    { className, invalid, onClear, action, disabled, value, defaultValue, onChange, ...props },
    ref
  ) {
    // Uncontrolled fallback so the clear button knows when to show.
    const [internal, setInternal] = useState<string>(
      typeof value === "string" ? value : ""
    );
    const controlled = value !== undefined;
    const displayed = controlled ? String(value) : internal;
    const hasValue = displayed !== "";

    function handleChange(event: ChangeEvent<HTMLInputElement>) {
      if (!controlled) setInternal(event.target.value);
      onChange?.(event);
    }

    return (
      <div className={cn("flex items-center gap-2", className)}>
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-secondary"
          />
          <input
            ref={ref}
            type="search"
            disabled={disabled}
            value={controlled ? value : internal}
            defaultValue={controlled ? undefined : defaultValue}
            onChange={handleChange}
            className={cn(controlStyles, "h-11 pl-10", invalid && "border-danger")}
            aria-invalid={invalid || undefined}
            {...props}
          />
          {onClear && hasValue ? (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear search"
              disabled={disabled}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-secondary transition-colors duration-(--duration-fast) hover:bg-surface-muted hover:text-ink"
            >
              <X size={15} strokeWidth={2.5} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {action}
      </div>
    );
  }
);
