import { Suspense } from "react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { primaryNav } from "@/config/navigation";
import { UserMenu } from "@/components/layout/user-menu";

export function SiteHeader() {
  return (
    <header className="border-b border-border">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          className="font-display text-2xl font-extrabold tracking-tight text-ink"
          aria-label="Yep — home"
        >
          Yep<span className="text-accent-strong">.</span>
        </Link>

        {primaryNav.length > 0 ? (
          <nav aria-label="Primary" className="flex items-center gap-6">
            {primaryNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm font-bold text-ink-secondary hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : null}

        <div className="flex items-center gap-3">
          <Badge variant="accent" className="max-sm:hidden">
            Stage 03 · Design system
          </Badge>
          <ThemeToggle />
          {/* Session state streams in without blocking the static shell. */}
          <Suspense fallback={<HeaderAuthFallback />}>
            <UserMenu />
          </Suspense>
        </div>
      </Container>
    </header>
  );
}

/** Same shape as the rendered state so the swap doesn't jump. */
function HeaderAuthFallback() {
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className="h-11 w-24" />
    </div>
  );
}
