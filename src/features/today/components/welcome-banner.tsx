"use client";

import { useSyncExternalStore } from "react";
import { CircleCheck, X } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { NowWelcomeKind } from "@/lib/first-run";

const COPY: Record<NowWelcomeKind, { title: string; body: (seasonTitle: string | null) => string }> = {
  "first-season": {
    title: "Your Season is in motion.",
    body: (title) =>
      title
        ? `“${title}” is live — and Now Playing is where you pick it up. Today's Scene below is ready when you are; one small step is plenty.`
        : "Your first Season is live, and Now Playing is where you pick it up. Today's Scene below is ready when you are; one small step is plenty.",
  },
  "new-season": {
    title: "Season created.",
    body: (title) =>
      title
        ? `“${title}” is live. Simple is fine — add your first small activity whenever you're ready.`
        : "Your Season is live. Simple is fine — add your first small activity whenever you're ready.",
  },
  "template-season": {
    title: "Your Season is live.",
    body: (title) =>
      title
        ? `“${title}” came from your personalised template — and every part of it is yours to change. Start with one activity, or just take a look around.`
        : "Everything came from your personalised template — and every part of it is yours to change. Start with one activity, or just take a look around.",
  },
};

/** Fired after a dismissal so the external store re-renders subscribers. */
const DISMISS_EVENT = "yep:welcome-banner-dismissed";

function subscribe(onStoreChange: () => void) {
  window.addEventListener(DISMISS_EVENT, onStoreChange);
  return () => window.removeEventListener(DISMISS_EVENT, onStoreChange);
}

/**
 * The Stage 08 welcome banner shown on Now Playing right after a
 * Season activation. Dismissal is remembered for the browser session
 * (sessionStorage, read through useSyncExternalStore so server and
 * hydration renders match) — the banner never claims progress that
 * doesn't exist.
 */
export function WelcomeBanner({
  kind,
  seasonTitle,
}: {
  kind: NowWelcomeKind;
  seasonTitle: string | null;
}) {
  const storageKey = `yep:now-welcome:${kind}`;
  const dismissed = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.sessionStorage.getItem(storageKey) === "1";
      } catch {
        return false;
      }
    },
    () => false
  );

  if (dismissed) return null;

  const copy = COPY[kind];

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage unavailable — dismissing for this render still works.
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  };

  return (
    <Card tone="featured" className="flex items-start gap-4 p-5" role="status">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-contrast">
        <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-ink-secondary">
        <p className="font-bold text-ink">{copy.title}</p>
        <p className="mt-1">{copy.body(seasonTitle)}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss this message"
        className="shrink-0 rounded-full p-1.5 text-ink-secondary transition-colors duration-(--duration-standard) ease-out-soft hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </Card>
  );
}
