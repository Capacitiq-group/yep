"use client";

import Link from "next/link";
import { Layers, Map as MapIcon, Move3d } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/button";
import { getSeasonCategory } from "@/features/seasons/types";
import { seasonStatusMeta } from "@/features/seasons/lifecycle";
import type { WorldData } from "../types";

/**
 * The restrained interface layer over the world (Stage 09 §5.5/§6).
 *
 * A quiet chip connects the environment to the real Season (title,
 * category, honest status — and "+N more" when other Seasons are also
 * in motion), the camera controls give every user a clear way home,
 * and the view toggle is the explicit path to the simplified view.
 * Nothing here blocks the scene or pretends to be the product.
 */

interface WorldOverlayProps {
  data: WorldData;
  onOverview: () => void;
  onToggleGuide: () => void;
  guideOpen: boolean;
  onToggleFlat: () => void;
}

export function WorldOverlay({ data, onOverview, onToggleGuide, guideOpen, onToggleFlat }: WorldOverlayProps) {
  const season = data.season;
  const category = season ? getSeasonCategory(season.category) : null;
  const statusMeta = season ? seasonStatusMeta[season.status as keyof typeof seasonStatusMeta] : null;

  return (
    <>
      {/* Season chip — top-left */}
      <div className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-6rem)] items-start gap-2 sm:left-4 sm:top-4">
        {season && category && statusMeta ? (
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface/95 p-2 pr-3 shadow-card backdrop-blur-sm">
            <Badge variant="accent" className="shrink-0 gap-1.5">
              <category.icon size={13} strokeWidth={2} aria-hidden="true" />
              {season.category === "custom" && season.customCategory ? season.customCategory : category.name}
            </Badge>
            <Link
              href={`/app/seasons/${season.id}`}
              className="min-w-0 truncate font-display text-sm font-bold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              title={season.title}
            >
              {season.title}
            </Link>
            <span className="text-xs font-bold text-ink-secondary">{statusMeta.label}</span>
            {data.extraActiveSeasonCount > 0 ? (
              <Link
                href="/app/seasons"
                className="shrink-0 text-xs font-bold text-accent-strong hover:underline"
              >
                +{data.extraActiveSeasonCount} more
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="pointer-events-auto rounded-2xl border border-border bg-surface/95 px-3 py-2 shadow-card">
            <p className="text-sm font-bold text-ink-secondary">
              No Season in motion yet
            </p>
          </div>
        )}
      </div>

      {/* Controls — top-right */}
      <div className="absolute right-3 top-3 flex flex-col gap-1.5 sm:right-4 sm:top-4">
        <IconButton
          variant="secondary"
          size="sm"
          aria-label="Back to the overview view"
          title="Overview"
          onClick={onOverview}
          className="shadow-card"
        >
          <MapIcon size={17} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <IconButton
          variant={guideOpen ? "primary" : "secondary"}
          size="sm"
          aria-label={guideOpen ? "Close the object guide" : "Open the object guide — a list of everything in the world"}
          title="Object guide"
          aria-expanded={guideOpen}
          onClick={onToggleGuide}
          className="shadow-card"
        >
          <Layers size={17} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <IconButton
          variant="secondary"
          size="sm"
          aria-label="Switch to the simplified flat view"
          title="Flat view"
          onClick={onToggleFlat}
          className="shadow-card"
        >
          <Move3d size={17} strokeWidth={2} aria-hidden="true" />
        </IconButton>
      </div>

      {/* Hint — bottom-left, quiet */}
      <p className="pointer-events-none absolute bottom-3 left-3 hidden rounded-xl border border-border bg-surface/90 px-3 py-1.5 text-xs font-bold text-ink-secondary shadow-card sm:block">
        Drag to look around · Scroll to zoom · Tap an object
      </p>
    </>
  );
}
