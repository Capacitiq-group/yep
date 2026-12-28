"use client";

import { forwardRef, type InputHTMLAttributes } from "react";

import { controlStyles } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

/**
 * Date input on the native control (`type="date"`), which brings the
 * platform picker, locale formatting and keyboard support. The clear
 * affordance is native; no custom calendar is rendered.
 */
export interface DateInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  function DateInput({ className, invalid, ...props }, ref) {
    return (
      <input
        ref={ref}
        type="date"
        className={cn(controlStyles, "h-11", invalid && "border-danger", className)}
        aria-invalid={invalid || undefined}
        {...props}
      />
    );
  }
);
