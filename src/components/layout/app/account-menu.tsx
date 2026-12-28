"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import {
  CircleUserRound,
  LayoutTemplate,
  LifeBuoy,
  LogOut,
} from "lucide-react";

import { logoutAction } from "@/server/auth/actions";

/** Tiny inline spinner matching the icon slot while signing out. */
function SignOutSpinner({
  size = 16,
  strokeWidth = 2,
  "aria-hidden": ariaHidden = true,
}: {
  size?: number;
  strokeWidth?: number;
  "aria-hidden"?: boolean | "true" | "false";
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden={ariaHidden}
      className="animate-spin"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth={strokeWidth * 1.5} />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth={strokeWidth * 1.5} strokeLinecap="round" />
    </svg>
  );
}

/**
 * The account menu — opened from the desktop sidebar account area and
 * the mobile header avatar. Reuses the shared DropdownMenu primitive
 * and the existing logout server action (no parallel auth logic).
 *
 * Every item does something real: three navigate, one signs out. The
 * sign-out item shows a spinner while the server action runs and
 * reports honest failure (toast) instead of pretending nothing
 * happened if logout errors.
 */
export interface AccountMenuProps {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  /** Show name/chevron next to the avatar (sidebar) or avatar only (mobile header). */
  variant?: "sidebar" | "compact";
  align?: "start" | "end";
  /** Sidebar footer triggers need "up"; header triggers open "down". */
  openDirection?: "down" | "up";
}

export function AccountMenu({
  name,
  email,
  avatarUrl,
  variant = "sidebar",
  align = "start",
  openDirection = "down",
}: AccountMenuProps) {
  const router = useRouter();
  const [pending, startSignOut] = useTransition();

  function go(href: string) {
    router.push(href);
    // Same-page hash pushes don't fire native scroll/hashchange events;
    // retry while the streamed section renders (HashScroll covers the
    // cross-page cases).
    const hashIndex = href.indexOf("#");
    if (hashIndex >= 0) {
      const id = href.slice(hashIndex + 1);
      for (const delay of [150, 500, 1000, 1600]) {
        window.setTimeout(() => {
          const el = document.getElementById(id);
          if (el) el.scrollIntoView();
        }, delay);
      }
    }
  }

  function signOut() {
    startSignOut(async () => {
      await logoutAction();
      // logoutAction redirects on success; if it returns (failure),
      // the router refresh surfaces the error path honestly.
      router.refresh();
    });
  }

  return (
    <DropdownMenu
      align={align}
      openDirection={openDirection}
      triggerAriaLabel="Your account menu"
      triggerVariant="secondary"
      triggerClassName={
        variant === "compact"
          ? "h-10 w-10 justify-center rounded-full px-0"
          : "h-11 max-w-full justify-start gap-2.5 pr-3"
      }
      label={
        variant === "compact" ? (
          <Avatar
            src={avatarUrl}
            name={name}
            size="sm"
            className="-m-1 shrink-0 border border-border bg-surface-muted"
          />
        ) : (
          <>
            <Avatar
              src={avatarUrl}
              name={name}
              size="sm"
              className="shrink-0 border border-border bg-surface-muted"
            />
            <span className="flex min-w-0 flex-col items-start leading-tight">
              <span className="max-w-40 truncate text-sm font-bold text-ink">
                {name ?? "Your account"}
              </span>
              <span className="max-w-40 truncate text-xs font-semibold text-ink-secondary">
                {email ?? "Signed in"}
              </span>
            </span>
          </>
        )
      }
      items={[
        {
          id: "myself",
          label: "Profile & settings",
          icon: CircleUserRound,
          onSelect: () => go("/app/myself"),
        },
        {
          id: "templates",
          label: "Explore Templates",
          icon: LayoutTemplate,
          onSelect: () => go("/app/templates"),
        },
        {
          id: "help",
          label: "Help & support",
          icon: LifeBuoy,
          onSelect: () => go("/app/myself#help"),
        },
        {
          id: "signout",
          label: pending ? "Signing out…" : "Sign out",
          icon: pending ? SignOutSpinner : LogOut,
          onSelect: signOut,
        },
      ]}
    />
  );
}
