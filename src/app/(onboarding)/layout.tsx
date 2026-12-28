import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { cacheLife, io } from "next/cache";

import { Container } from "@/components/ui/container";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { ensureProfile, getProfile } from "@/server/auth/profile-service";
import { requireUser } from "@/server/auth/session";

/**
 * Copyright year, cached — same pattern as the other layouts
 * (Cache Components: `new Date()` is unstable during prerendering).
 */
async function getCopyrightYear(): Promise<number> {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

/**
 * Onboarding has an intentional layout (Stage 05): unmistakably Yep,
 * but deliberately NOT the application shell — no sidebar, no bottom
 * navigation, no app destinations. One focused journey with room to
 * breathe, and a standing reassurance that progress saves as you go.
 *
 * The proxy performs the optimistic session check; this layout is the
 * authoritative guard for the onboarding area and the owner of the
 * completion gate: a user who has already finished onboarding is sent
 * to the app, never back through the wizard. Session-dependent work
 * happens inside a Suspense boundary, matching Cache Components rules.
 */
export const instant = false;

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <OnboardingShell>{children}</OnboardingShell>
    </Suspense>
  );
}

async function OnboardingShell({
  children,
}: {
  children: React.ReactNode;
}) {
  await io();

  const user = await requireUser("/onboarding");
  await ensureProfile(user.id, user.displayNameFallback);

  // ── Completion gate ───────────────────────────────────────────────
  // Completed onboarding is never shown again. The check is the same
  // profile field the (application) layout enforces in the opposite
  // direction — the pair cannot form a redirect loop.
  const profile = await getProfile(user.id);
  if (profile?.onboarding_completed) {
    redirect("/app/now");
  }

  const currentYear = await getCopyrightYear();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            className="font-display text-2xl font-extrabold tracking-tight text-ink"
            aria-label="Yep — back to home"
          >
            Yep<span className="text-accent-strong">.</span>
          </Link>
          <p className="hidden text-xs font-semibold text-ink-secondary sm:block">
            Your progress saves as you go — leave and come back any time.
          </p>
        </Container>
      </header>

      <main id="main" className="flex-1 py-10 sm:py-14">
        <Container className="mx-auto max-w-2xl">{children}</Container>
      </main>

      <footer className="border-t border-border">
        <Container className="flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-ink-secondary">
          <p>&copy; {currentYear} Yep</p>
          <div className="flex items-center gap-4">
            <p className="sm:hidden">Your progress saves as you go.</p>
            {/* Leaving is always allowed: the account resumes at its
                saved step on the next sign-in. */}
            <SignOutButton variant="ghost" size="sm" />
          </div>
        </Container>
      </footer>
    </div>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center">
          <span className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Yep<span className="text-accent-strong">.</span>
          </span>
        </Container>
      </header>
      <main id="main" className="flex-1" />
    </div>
  );
}
