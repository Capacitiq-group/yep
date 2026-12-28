import Link from "next/link";

import { Container } from "@/components/ui/container";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { requireUser } from "@/server/auth/session";
import { getProfile } from "@/server/auth/profile-service";
import { getAvatarSignedUrl } from "@/server/auth/avatar-service";

/**
 * App shell header for the signed-in area. Rendered inside the guarded
 * (application) layout, so a profile is always available here.
 */
export async function AppHeader() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const avatarUrl = profile?.avatar_url
    ? await getAvatarSignedUrl(user.id, profile.avatar_url)
    : null;

  const initials = (profile?.display_name ?? user.displayNameFallback ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="border-b border-border">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/app"
          className="font-display text-2xl font-extrabold tracking-tight text-ink"
          aria-label="Yep — application home"
        >
          Yep<span className="text-accent-strong">.</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/app/settings"
            className="hidden text-sm font-bold text-ink-secondary hover:text-ink sm:block"
          >
            Settings
          </Link>
          <ThemeToggle />
          <Link
            href="/app/settings"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-muted"
            aria-label="Your profile and settings"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed private URL, not a public static asset
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="font-display text-sm font-extrabold text-ink-secondary">
                {initials || "Y"}
              </span>
            )}
          </Link>
          <div className="max-sm:hidden">
            <SignOutButton variant="secondary" size="sm" />
          </div>
          <div className="sm:hidden">
            <SignOutButton variant="ghost" size="sm" />
          </div>
        </div>
      </Container>
    </header>
  );
}
