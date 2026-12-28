"use client";

import { logoutAction } from "@/server/auth/actions";

import { SubmitButton } from "@/components/ui/submit-button";

/**
 * Sign-out control — posts the logout server action (session cleared
 * server-side, then redirect to the public landing page).
 */
export function SignOutButton({
  variant = "ghost",
  size = "md",
}: {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <form action={logoutAction} className="inline-flex">
      <SubmitButton variant={variant} size={size}>
        Sign out
      </SubmitButton>
    </form>
  );
}
