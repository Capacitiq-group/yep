import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { primaryNav } from "@/config/navigation";
import { siteConfig } from "@/config/site";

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
            Stage 01 · Foundations
          </Badge>
          <a
            href={siteConfig.repository}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-bold text-ink-secondary hover:text-ink"
          >
            GitHub
          </a>
        </div>
      </Container>
    </header>
  );
}
