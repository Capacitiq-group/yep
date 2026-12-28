import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Foundation button — implements the full interaction-state standard:
 * default, hover, focus-visible, pressed, disabled, loading.
 * Touch targets are >= 40px; the md/lg sizes clear 44px.
 *
 * Variants: primary, secondary, tertiary, outline, danger.
 * `ghost` remains as a deprecated alias of `tertiary`.
 *
 * Icon-only buttons must use `IconButton` (or pass square size classes)
 * and always carry an accessible label — icons never substitute for
 * important text labels.
 */

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "tertiary"
  | "outline"
  | "danger"
  | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const baseStyles =
  "inline-flex select-none items-center justify-center gap-2 rounded-button font-sans font-bold " +
  "transition-[background-color,border-color,color,box-shadow] duration-(--duration-standard) ease-out-soft " +
  "active:translate-y-px disabled:pointer-events-none disabled:opacity-45 " +
  "aria-disabled:pointer-events-none aria-disabled:opacity-45";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-strong text-accent-contrast hover:bg-accent-strong-hover",
  secondary:
    "border border-border-strong bg-surface text-ink hover:bg-surface-muted",
  tertiary:
    "text-accent-strong hover:bg-accent-soft",
  outline:
    "border border-border-strong bg-transparent text-accent-strong hover:bg-accent-soft",
  danger:
    "bg-danger text-danger-contrast hover:bg-danger-hover",
  ghost: "text-accent-strong hover:bg-accent-soft", // deprecated alias of tertiary
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-13 px-7 text-base",
};

const iconSizeStyles: Record<ButtonSize, string> = {
  sm: "h-10 w-10 p-0",
  md: "h-11 w-11 p-0",
  lg: "h-13 w-13 p-0",
};

export function buttonStyles(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string
): string {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables interaction; keeps the label honest. */
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export interface IconButtonProps
  extends Omit<ButtonProps, "children" | "aria-label"> {
  /** Required: the accessible name. Icons are never the only label. */
  "aria-label": string;
  /** The icon (or any single visual), aria-hidden by the caller. */
  children: ButtonProps["children"];
}

/**
 * Square, icon-only button. Same variants and states as Button; the
 * aria-label is enforced in the type signature so it cannot be omitted.
 */
export function IconButton({
  variant = "secondary",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        baseStyles,
        variantStyles[variant],
        iconSizeStyles[size],
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("animate-spin", className)}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      width="1em"
      height="1em"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
