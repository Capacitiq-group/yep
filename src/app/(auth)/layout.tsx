import Link from "next/link";

import { Container } from "@/components/ui/container";

/** Fixed at build time so prerendered auth pages stay cacheable. */
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Auth screens share a focused, minimal chrome — unmistakably Yep
 * (same canvas, typography, rounded cards) but without the marketing
 * navigation, so nothing distracts from the task.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center">
          <Link
            href="/"
            className="font-display text-2xl font-extrabold tracking-tight text-ink"
            aria-label="Yep — back to home"
          >
            Yep<span className="text-accent-strong">.</span>
          </Link>
        </Container>
      </header>
      <main id="main" className="flex-1 py-12 sm:py-16">
        <Container className="mx-auto max-w-md">{children}</Container>
      </main>
      <footer className="border-t border-border">
        <Container className="flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-ink-secondary">
          <p>&copy; {CURRENT_YEAR} Yep</p>
          <p className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
          </p>
        </Container>
      </footer>
    </div>
  );
}
