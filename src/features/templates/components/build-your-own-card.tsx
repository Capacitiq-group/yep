import Link from "next/link";

import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CirclePlus } from "lucide-react";

/**
 * Build Your Own — the ever-present honest alternative to templates.
 * Choosing a template must never be the only way to start. Since the
 * Stage 07 engine shipped, the card links straight into real Season
 * creation: shape everything yourself, step by step.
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
          You don&rsquo;t need a template to start. Shape a Season completely
          from scratch — what you want, why it matters, and the first
          milestones if you want them. Keep it simple; add detail later.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/app/seasons/new/own" className={buttonStyles("primary", "md")}>
            Build my own Season
          </Link>
          <Link href="/app/now" className="text-sm font-bold text-accent-strong hover:underline">
            Back to Now Playing &rarr;
          </Link>
        </div>
      </div>
    </Card>
  );
}
