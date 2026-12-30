import { Suspense } from "react";
import { redirect } from "next/navigation";
import { cacheLife, io } from "next/cache";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app/app-sidebar";
import { MobileNav } from "@/components/layout/app/mobile-nav";
import { HashScroll } from "@/components/layout/app/hash-scroll";
import { SyncAccountPreferences } from "@/components/theme/sync-account-preferences";
import { ensureProfile, getPreferences, getProfile } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";

/**
 * Copyright year, cached: `new Date()` is an unstable value during
 * prerendering (Cache Components), so it must live behind a cache
 * boundary — same pattern as the marketing footer.
 */
async function getCopyrightYear(): Promise<number> {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

/**
 * Opt out of Next 16.3 instant-navigation validation for this segment:
 * every page here reads the session (and supabase-js consults token
 * expiry via Date.now()). The official Cache Components migration
 * guide sets `instant = false` on the layout for exactly this case;
 * adopting `use cache: private` for session reads is future work.
 */
export const instant = false;

/**
 * Guarded shell for the signed-in application area (Stage 04).
 *
 * Desktop (lg+): persistent left sidebar with primary navigation,
 * Template Library entry, appearance control and the account area.
 * Mobile/tablet: compact top header plus a fixed bottom navigation
 * bar; content reserves space for the bar and the safe area.
 *
 * The proxy performs an optimistic session check; this layout is the
 * authoritative guard. Runtime work (session read, profile self-heal,
 * onboarding gate) happens inside a Suspense boundary — the static
 * shell ships while the session check streams — matching Cache
 * Components rules.
 */
export default function ApplicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <GuardedShell>{children}</GuardedShell>
    </Suspense>
  );
}

async function GuardedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  // Everything below reads the session (and supabase-js consults token
  // expiry via Date.now() internally). `await io()` suspends during
  // prerendering, so the static shell ships the fallback and all
  // session-dependent UI renders at request time — the documented
  // [dynamic] fix for unstable reads inside a Suspense boundary.
  await io();

  const user = await requireUser("/app/now");
  await ensureProfile(user.id, user.displayNameFallback);

  // ── Onboarding gate (Stage 05) ────────────────────────────────────
  // Entering /app/** manually before finishing onboarding redirects to
  // the saved step. Fails closed: an unreadable profile counts as "not
  // onboarded", and the (onboarding) layout makes the same choice, so
  // the pair can never form a redirect loop.
  const profile = await getProfile(user.id);
  if (!profile?.onboarding_completed) {
    redirect("/onboarding");
  }

  const preferences = await getPreferences(user.id);
  const currentYear = await getCopyrightYear();

  return (
    <div className="flex min-h-dvh">
      {/* Adopt the account's theme, reduced-motion and density choice
          (Stage 02 columns now applied by the Stage 03 theme engine,
          extended by Workstream 3 with content density). */}
      <SyncAccountPreferences
        theme={preferences?.theme ?? null}
        reducedMotion={preferences?.reduced_motion ?? null}
        density={preferences?.density ?? null}
      />

      {/* Desktop sidebar (lg+) */}
      <AppSidebar />

      {/* Content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact header on mobile/tablet only */}
        <AppHeader />
        <HashScroll />

        {/* Bottom padding reserves space for the fixed mobile nav and
            the device safe area; desktop needs none. */}
        <main
          id="main"
          className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0"
        >
          {children}
        </main>

        <footer className="border-t border-border">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-ink-secondary sm:px-6 lg:px-8">
            <p>&copy; {currentYear} Yep &mdash; your records stay private.</p>
          </div>
        </footer>
      </div>

      {/* Fixed mobile bottom navigation (below lg) */}
      <MobileNav />
    </div>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <span className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Yep<span className="text-accent-strong">.</span>
          </span>
          <span className="h-8 w-24 animate-pulse rounded-lg bg-surface-muted" />
        </div>
      </header>
      <main id="main" className="flex-1" />
    </div>
  );
}
