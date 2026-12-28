import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

/**
 * Public entry screen — the access point to the product.
 *
 * Deliberately NOT a marketing site and NOT a development showcase:
 * Yep branding, a welcome, one honest paragraph about what the product
 * does, and the two doors in (sign in, create account). Visitors
 * arriving here signed in never see this page — the proxy routes them
 * straight to the application.
 */

export const metadata = {
  title: "Welcome to Yep",
  description:
    "A place to organise what matters, work towards your goals and keep track of the progress you make along the way.",
};

export default function HomePage() {
  return (
    <Container className="flex flex-1 flex-col justify-center py-16 sm:py-24">
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        {/* Wordmark — the product's own name, not a campaign headline */}
        <p
          aria-hidden="true"
          className="font-display text-4xl font-extrabold tracking-tight text-ink"
        >
          Yep<span className="text-accent-strong">.</span>
        </p>
        <h1 className="mt-8 font-display text-display font-extrabold text-balance text-ink">
          Your life. Your direction.{" "}
          <span className="text-accent-strong">Your pace.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-secondary">
          A place to organise what matters, work towards your goals and keep
          track of the progress you make along the way.
        </p>

        <div className="mt-10 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
          <Link href="/register" className={buttonStyles("primary", "lg", "w-full sm:w-auto")}>
            Create account
          </Link>
          <Link href="/login" className={buttonStyles("secondary", "lg", "w-full sm:w-auto")}>
            Sign in
          </Link>
        </div>

        {/* The founding promise, stated once and quietly */}
        <p className="mt-12 max-w-md rounded-card border border-accent-border bg-accent-soft px-5 py-4 font-display text-sm font-bold leading-relaxed text-ink">
          {siteConfig.promise}
        </p>
      </div>
    </Container>
  );
}
