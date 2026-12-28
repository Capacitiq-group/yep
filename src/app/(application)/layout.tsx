import { Suspense } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { SyncAccountPreferences } from "@/components/theme/sync-account-preferences";
import { ensureProfile, getPreferences } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";

/** Fixed at build time so any prerendered shell stays cacheable. */
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Guarded shell for the signed-in application area.
 *
 * The proxy performs an optimistic session check; this layout is the
 * authoritative guard. Runtime work (session read, profile self-heal)
 * happens inside a Suspense boundary — the static shell ships while
 * the session check streams — matching Cache Components rules.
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
  const user = await requireUser("/app");
  await ensureProfile(user.id, user.displayNameFallback);
  const preferences = await getPreferences(user.id);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Adopt the account's theme + reduced-motion choice (Stage 02
          columns now applied by the Stage 03 theme engine). */}
      <SyncAccountPreferences
        theme={preferences?.theme ?? null}
        reducedMotion={preferences?.reduced_motion ?? null}
      />
      <AppHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-ink-secondary sm:px-6 lg:px-8">
          <p>&copy; {CURRENT_YEAR} Yep &mdash; your records stay private.</p>
          <p>Stage 03 of 20</p>
        </div>
      </footer>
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
