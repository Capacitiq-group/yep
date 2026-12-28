"use client";

import { useFormStatus } from "react-dom";

import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * Submit button wired to its parent form's pending state through
 * react-dom's useFormStatus — honest loading feedback for every form
 * without threading `pending` through each page manually.
 */
export function SubmitButton({
  children,
  ...props
}: Omit<ButtonProps, "type" | "loading">) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" loading={pending} aria-disabled={pending || undefined} {...props}>
      {children}
    </Button>
  );
}
