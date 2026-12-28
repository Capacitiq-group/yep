import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Avatar — profile image with an initials fallback. Images use signed,
 * private URLs where they come from user uploads, so plain <img> is
 * deliberate (Next Image optimisation is disabled for those URLs).
 * The fallback carries no alt text (decorative); name the avatar via
 * aria-label on a wrapping link when it is interactive.
 */

export type AvatarSize = "sm" | "md" | "lg" | "xl";

const sizeStyles: Record<AvatarSize, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-16 w-16 text-xl",
};

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  src?: string | null;
  alt?: string;
  /** Used to derive initials when no image is present. */
  name?: string | null;
  size?: AvatarSize;
}

export function initialsFor(name: string | null | undefined): string {
  return (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({
  src,
  alt,
  name,
  size = "md",
  className,
  children,
  ...props
}: AvatarProps) {
  const initials = initialsFor(name);

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-muted font-display font-extrabold text-ink-secondary",
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed private URLs are user data, not static assets
        <img src={src} alt={alt ?? ""} className="h-full w-full object-cover" />
      ) : initials ? (
        <span aria-hidden="true">{initials}</span>
      ) : (
        (children as ReactNode) ?? (
          <span aria-hidden="true">Y</span>
        )
      )}
    </span>
  );
}
