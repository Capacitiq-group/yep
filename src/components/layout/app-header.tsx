import Link from "next/link";

import { AccountMenu } from "@/components/layout/app/account-menu";
import { Container } from "@/components/ui/container";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getProfile } from "@/server/auth/profile-service";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";
import { requireUser } from "@/server/auth/session";

/**
 * Compact application header for mobile and tablet (below lg, where
 * the sidebar takes over). The account avatar opens the shared account
 * menu — Explore Templates, Myself, Help and Sign out all live there,
 * so secondary destinations are never more than one tap away.
 *
 * Rendered inside the guarded (application) layout: a profile is
 * always available here.
 */
export async function AppHeader() {
  const user = await requireUser("/app/now");
  const profile = await getProfile(user.id);
  const avatarUrl = profile?.avatar_url
    ? await getAvatarSignedUrl(user.id, profile.avatar_url)
    : null;

  return (
    <header className="border-b border-border bg-canvas lg:hidden">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/app/now"
          className="font-display text-2xl font-extrabold tracking-tight text-ink"
          aria-label="Yep — Now Playing"
        >
          Yep<span className="text-accent-strong">.</span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AccountMenu
            name={profile?.display_name ?? user.displayNameFallback}
            email={user.email}
            avatarUrl={avatarUrl}
            variant="compact"
            align="end"
          />
        </div>
      </Container>
    </header>
  );
}
