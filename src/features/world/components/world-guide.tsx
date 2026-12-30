"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/button";
import { describeDueDate } from "@/lib/utils/dates";
import type { WorldData, WorldLayout } from "../types";

/**
 * The object guide (Stage 09 §11).
 *
 * Every object in the world, as a real HTML list: destinations in
 * order, open steps, waiting entries, and the honest current position.
 * It is the keyboard and screen-reader route to the same selection the
 * 3D scene offers — choosing an entry opens the identical contextual
 * panel (and focuses the camera when the 3D layer is live). The guide
 * is also the structural heart of the no-WebGL fallback view, so the
 * semantic presentation always exists, with or without rendering.
 */

interface WorldGuideProps {
  data: WorldData;
  layout: WorldLayout;
  selection: { type: "activity" | "milestone"; id: string } | null;
  onSelect: (selection: { type: "activity" | "milestone"; id: string }) => void;
  onClose: () => void;
  /** Fallback mode renders the same content inline, without overlay chrome. */
  embedded?: boolean;
}

const milestoneBadge: Record<string, { label: string; variant: "positive" | "accent" | "neutral" }> = {
  reached: { label: "Reached", variant: "positive" },
  next: { label: "Next", variant: "accent" },
  ahead: { label: "Ahead", variant: "neutral" },
};

const activityBadge: Record<string, { label: string; variant: "positive" | "warning" | "accent" | "info" | "neutral" }> = {
  today: { label: "Today", variant: "accent" },
  overdue: { label: "Past its date", variant: "warning" },
  upcoming: { label: "Coming up", variant: "neutral" },
  someday: { label: "No date yet", variant: "neutral" },
  waiting: { label: "Waiting", variant: "info" },
};

export function WorldGuide({ data, layout, selection, onSelect, onClose, embedded = false }: WorldGuideProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!embedded) listRef.current?.focus();
  }, [embedded]);

  const body = (
    <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-4 py-4 sm:px-5">
      {/* You are here — the honest position */}
      <section aria-labelledby="guide-here-heading" className="flex flex-col gap-2">
        <h3 id="guide-here-heading" className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          You are here
        </h3>
        <p className="text-sm leading-relaxed text-ink-secondary">
          {layout.youAreHere ? layout.youAreHere.label : "Somewhere calm."}
        </p>
      </section>

      {/* Destinations */}
      {layout.milestones.length > 0 ? (
        <section aria-labelledby="guide-milestones-heading" className="flex flex-col gap-2">
          <h3 id="guide-milestones-heading" className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Destinations ({data.completedMilestoneCount}/{data.milestones.length} reached)
          </h3>
          <ul className="flex flex-col gap-2">
            {layout.milestones.map((milestone) => {
              const badge = milestoneBadge[milestone.visual];
              const active = selection?.type === "milestone" && selection.id === milestone.id;
              return (
                <li key={milestone.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ type: "milestone", id: milestone.id })}
                    aria-current={active ? "true" : undefined}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-bold transition-colors duration-(--duration-fast) ease-out-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      active
                        ? "border-accent-border bg-accent-soft text-accent-strong"
                        : "border-border bg-surface text-ink hover:bg-surface-muted"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{milestone.title}</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* Open steps */}
      {layout.activities.length > 0 ? (
        <section aria-labelledby="guide-activities-heading" className="flex flex-col gap-2">
          <h3 id="guide-activities-heading" className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Open steps ({layout.activities.length})
          </h3>
          <ul className="flex flex-col gap-2">
            {layout.activities.map((activity) => {
              const badge = activityBadge[activity.visual];
              const active = selection?.type === "activity" && selection.id === activity.id;
              const due = activity.dueDate ? describeDueDate(activity.dueDate, data.today) : null;
              return (
                <li key={activity.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ type: "activity", id: activity.id })}
                    aria-current={active ? "true" : undefined}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors duration-(--duration-fast) ease-out-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      active
                        ? "border-accent-border bg-accent-soft"
                        : "border-border bg-surface hover:bg-surface-muted"
                    }`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-bold text-ink">{activity.title}</span>
                      {due ? <span className="text-xs text-ink-muted">{due.label}</span> : null}
                    </span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
          {data.activities.length >= 20 ? (
            <p className="text-xs leading-relaxed text-ink-muted">
              Showing the nearest steps — the Season page holds the complete picture.
            </p>
          ) : null}
        </section>
      ) : null}

      {!layout.hasSeason ? (
        <p className="text-sm leading-relaxed text-ink-secondary">
          Start a Season and this guide fills with destinations and steps.
        </p>
      ) : null}
    </div>
  );

  if (embedded) return body;

  return (
    <div
      ref={listRef}
      tabIndex={-1}
      role="complementary"
      aria-label="World object guide"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="pointer-events-auto absolute inset-y-3 right-3 z-10 flex max-w-[20rem] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-dialog outline-none motion-safe:duration-(--duration-standard) motion-safe:ease-out-soft sm:inset-y-4 sm:right-4"
    >
      <div className="flex items-center justify-between border-b border-divider px-4 py-3 sm:px-5">
        <div>
          <p className="eyebrow">World guide</p>
          <h2 className="font-display text-lg font-bold text-ink">Everything out there</h2>
        </div>
        <IconButton variant="tertiary" size="sm" aria-label="Close the object guide" onClick={onClose}>
          <X size={17} strokeWidth={2} aria-hidden="true" />
        </IconButton>
      </div>
      {body}
    </div>
  );
}
