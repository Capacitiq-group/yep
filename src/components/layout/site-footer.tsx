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
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-secondary">
          <p>&copy; {new Date().getFullYear()} Yep. Foundations release &mdash; stage 01 of 20.</p>
          <p>Next.js on Vercel &middot; Supabase backend</p>
        </div>
      </Container>
    </footer>
  );
}
