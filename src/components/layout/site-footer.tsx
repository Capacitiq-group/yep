import Link from "next/link";
import { cacheLife } from "next/cache";

import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

/**
 * Site footer. `use cache` + `cacheLife("max")` lets the copyright year
 * be read once and served statically under Cache Components.
 */
export async function SiteFooter() {
  "use cache";
  cacheLife("max");

  return (
    <footer className="border-t border-border">
      <Container className="flex flex-col gap-6 py-10">
        <p className="max-w-xl font-display text-lg font-semibold leading-snug text-ink">
          &ldquo;{siteConfig.principle}&rdquo;
        </p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-secondary">
          <Link href="/design-system" className="font-semibold hover:text-ink">
            Design system
          </Link>
          <Link href="/terms" className="font-semibold hover:text-ink">
            Terms
          </Link>
          <Link href="/privacy" className="font-semibold hover:text-ink">
            Privacy
          </Link>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-secondary">
          <p>&copy; {new Date().getFullYear()} Yep. Design system release &mdash; stage 03 of 20.</p>
          <p>Next.js on Vercel &middot; Supabase backend</p>
        </div>
      </Container>
    </footer>
  );
}
