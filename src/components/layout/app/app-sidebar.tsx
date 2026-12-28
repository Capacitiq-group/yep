import Link from "next/link";
import { LifeBuoy } from "lucide-react";

import { AccountMenu } from "@/components/layout/app/account-menu";
import { SidebarNav } from "@/components/layout/app/sidebar-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getProfile } from "@/server/auth/profile-service";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { requireUser } from "@/server/auth/session";

/**
 * Persistent desktop sidebar (lg+): wordmark, primary navigation,
 * the ever-present Template Library entry, then theme, help and the
 * account area at the bottom. Data is fetched here (inside the guarded
 * shell's Suspense boundary) and handed to the client nav and account
 * menu as plain props.
 */
export async function AppSidebar() {
  const user = await requireUser("/app/now");
  const profile = await getProfile(user.id);
  const avatarUrl = profile?.avatar_url
    ? await getAvatarSignedUrl(user.id, profile.avatar_url)
    : null;

  const name = profile?.display_name ?? user.displayNameFallback;

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-canvas lg:flex">
      {/* Wordmark */}
      <div className="flex h-16 items-center border-b border-border px-5">
        <Link
          href="/app/now"
          className="font-display text-2xl font-extrabold tracking-tight text-ink"
          aria-label="Yep — Now Playing"
        >
          Yep<span className="text-accent-strong">.</span>
        </Link>
      </div>

      {/* Primary navigation + Template Library */}
      <SidebarNav />

      {/* Bottom: help, appearance, account */}
      <div className="flex flex-col gap-2 border-t border-border px-3 py-3">
        <Link
          href="/app/myself#help"
          className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-bold text-ink-secondary transition-colors duration-(--duration-fast) hover:bg-surface-muted hover:text-ink"
        >
          <LifeBuoy size={20} strokeWidth={2} aria-hidden="true" />
          Help &amp; support
        </Link>
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
            Appearance
          </span>
          <ThemeToggle />
        </div>
        <AccountMenu
          name={name}
          email={user.email}
          avatarUrl={avatarUrl}
          variant="sidebar"
          openDirection="up"
        />
      </div>
    </aside>
  );
}
