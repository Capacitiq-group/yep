import Link from "next/link";

import { Card } from "@/components/ui/card";
import { CirclePlus } from "lucide-react";

/**
 * Build Your Own — the ever-present honest alternative to templates.
 * Choosing a template must never be the only way to start, and the
 * action must never pretend to do something that isn't built yet:
 * plan building from scratch arrives with the Stage 07 engine, so the
 * card explains that plainly and offers the real destinations that
 * exist today.
 */
export function BuildYourOwnCard() {
  return (
    <Card tone="featured" className="h-full">
      <div className="flex h-full flex-col p-6">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-accent-border bg-surface text-accent-strong">
          <CirclePlus size={22} strokeWidth={2} aria-hidden="true" />
        </span>
        <h2 className="mt-4 font-display text-h3 font-bold text-ink">
          Build your own
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          You don&rsquo;t need a template to start. Building a plan completely
          from scratch is part of the next update — when it arrives you
          &rsquo;ll shape everything yourself, step by step.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/app/now"
            className="text-sm font-bold text-accent-strong hover:underline"
          >
            Back to Now Playing &rarr;
          </Link>
        </div>
      </div>
    </Card>
  );
}
