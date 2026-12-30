"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSeasonCategory } from "@/features/seasons/types";
import { seasonStatusMeta } from "@/features/seasons/lifecycle";
import type { WorldData, WorldLayout } from "../types";
import type { Selection } from "./world-scene";
import { SelectionPanel } from "./selection-panel";
import { WorldGuide } from "./world-guide";

/**
 * The functional fallback (Stage 09 §10).
 *
 * Reliability, not replacement: when WebGL is unavailable, the context
 * is lost or the renderer fails, the SAME data stays fully usable in a
 * brand-compliant flat view — destinations and steps listed, the same
 * panels, the same real actions. It never pretends to be the 3D world
 * and never blocks the work.
 */

interface WorldFallbackProps {
  data: WorldData;
  layout: WorldLayout;
  /** Why the fallback is shown — shown honestly, once, quietly. */
  reason: "unsupported" | "context-lost" | "error" | "preferred";
  /** Offered when the 3D layer can plausibly come back (manual switch). */
  onRestore?: () => void;
}

export function WorldFallback({ data, layout, reason, onRestore }: WorldFallbackProps) {
  const [selection, setSelection] = useState<Selection>(null);

  const season = data.season;
  const category = season ? getSeasonCategory(season.category) : null;
  const statusMeta = season ? seasonStatusMeta[season.status as keyof typeof seasonStatusMeta] : null;

  const reasonCopy =
    reason === "unsupported"
      ? "Your browser can't render 3D, so you're seeing the flat map of the same world."
      : reason === "context-lost"
        ? "The 3D view was interrupted by your device, so you're seeing the flat map of the same world."
        : reason === "error"
          ? "The 3D view hit a snag, so you're seeing the flat map of the same world."
          : "You've switched to the flat map — the same world, without the 3D.";

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-canvas">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {season && category && statusMeta ? (
            <>
              <Badge variant="accent" className="gap-1.5">
                <category.icon size={13} strokeWidth={2} aria-hidden="true" />
                {season.category === "custom" && season.customCategory ? season.customCategory : category.name}
              </Badge>
              <h2 className="font-display text-lg font-bold text-ink">{season.title}</h2>
              <span className="text-xs font-bold text-ink-secondary">{statusMeta.label}</span>
              {data.extraActiveSeasonCount > 0 ? (
                <Badge variant="outline">+{data.extraActiveSeasonCount} more in motion</Badge>
              ) : null}
            </>
          ) : (
            <h2 className="font-display text-lg font-bold text-ink">Your world awaits a Season</h2>
          )}
        </div>
        <p className="text-sm text-ink-secondary">{reasonCopy}</p>
        {onRestore ? (
          <div>
            <Button variant="secondary" size="sm" onClick={onRestore}>
              Return to the 3D world
            </Button>
          </div>
        ) : null}
        {layout.youAreHere ? (
          <p className="text-sm font-bold text-ink">
            You are here: <span className="text-ink-secondary">{layout.youAreHere.label}</span>
          </p>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" aria-label="Flat world map">
        <WorldGuide
          data={data}
          layout={layout}
          selection={selection}
          onSelect={setSelection}
          onClose={() => setSelection(null)}
          embedded
        />
      </div>

      {selection ? (
        <div className="absolute inset-0 z-10">
          <button
            type="button"
            aria-label="Back to the map"
            className="absolute inset-0 bg-ink/20"
            onClick={() => setSelection(null)}
          />
          <SelectionPanel
            data={data}
            selection={selection}
            onClose={() => setSelection(null)}
            onSelect={setSelection}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Small honest notice for the "preferred" flat state, when wanted. */
export function FallbackNotice({ reason }: { reason: WorldFallbackProps["reason"] }) {
  if (reason === "preferred") {
    return (
      <Alert variant="info" title="Flat view">
        The 3D world is one tap away whenever you want it.
      </Alert>
    );
  }
  return null;
}
