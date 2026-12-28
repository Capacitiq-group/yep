"use client";

import { forwardRef, type TextareaHTMLAttributes } from "react";

import { controlStyles } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

/**
 * Multi-line text input. Same interaction states as every other Yep
 * control; vertical resize only so layouts stay predictable.
 */
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className, invalid, rows = 4, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        className={cn(
          controlStyles,
          "min-h-24 resize-y py-2.5",
          invalid && "border-danger",
          className
        )}
        aria-invalid={invalid || undefined}
        {...props}
      />
    );
  }
);
