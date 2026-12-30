"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";

import { useTheme } from "@/components/theme/theme-provider";
import { buildWorldLayout } from "../mapping";
import { useWebGLAvailable } from "../hooks/use-webgl";
import { useWorldPalette } from "../hooks/use-world-palette";
import type { WorldData } from "../types";
import type { WorldCameraControls } from "./camera-rig";
import type { Selection } from "./world-scene";
import { SelectionPanel } from "./selection-panel";
import { WorldGuide } from "./world-guide";
import { WorldFallback } from "./world-fallback";
import { WorldOverlay } from "./world-overlay";

/**
 * The immersive Now Playing experience (Stage 09).
 *
 * Orchestrates the world as the primary experience of the page: the
 * 3D environment when the device can render it, the honest functional
 * fallback when it can't, the object guide for keyboard and screen
 * reader users, and the contextual panels — identical across all
 * three. Mounts the canvas client-only (dynamic import keeps the
 * three.js bundle out of every other route) and treats reduced motion
 * as a first-class rendering mode, not an afterthought.
 */

const WorldCanvas = dynamic(() => import("./world-canvas"), {
  ssr: false,
  loading: () => <WorldLoading />,
});

function WorldLoading() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-canvas" aria-busy="true">
      <span
        className="h-10 w-10 animate-pulse rounded-full border-4 border-accent-border motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-sm font-bold text-ink-secondary">Preparing your world…</p>
      <span className="sr-only">The 3D world is loading.</span>
    </div>
  );
}

type WorldMode = "detecting" | "loading" | "immersive" | "fallback";
type FallbackReason = "unsupported" | "context-lost" | "error" | "preferred";

export function WorldExperience({ data }: { data: WorldData }) {
  const { reducedMotion } = useTheme();
  const palette = useWorldPalette();
  const layout = useMemo(() => buildWorldLayout(data), [data]);
  const webgl = useWebGLAvailable();

  const [contextLost, setContextLost] = useState(false);
  const [renderFailed, setRenderFailed] = useState(false);
  const [flatPreferred, setFlatPreferred] = useState(false);

  const [rawSelection, setSelection] = useState<Selection>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const cameraControls = useRef<WorldCameraControls | null>(null);

  const immersive = webgl === true && !contextLost && !renderFailed && !flatPreferred;

  const mode: WorldMode =
    webgl === null
      ? "detecting"
      : immersive
        ? "loading" // the dynamic canvas shows its own loading state
        : "fallback";

  const fallbackReason: FallbackReason = flatPreferred
    ? "preferred"
    : contextLost
      ? "context-lost"
      : renderFailed
        ? "error"
        : "unsupported";

  /* When the selected object leaves the world (outcome recorded and
     refresh landed), the panel closes gracefully — the world itself
     is the confirmation. Derived during render, so no effect is
     needed and the panel never renders against stale data. */
  const selection: Selection = useMemo(() => {
    if (!rawSelection) return null;
    if (rawSelection.type === "activity" && !data.activities.some((a) => a.id === rawSelection.id)) {
      return null;
    }
    if (rawSelection.type === "milestone" && !data.milestones.some((m) => m.id === rawSelection.id)) {
      return null;
    }
    return rawSelection;
  }, [rawSelection, data]);

  const handleSelect = (next: Selection) => {
    setSelection(next);
    if (next) setGuideOpen(false);
  };

  /* Keyboard camera control (§11): the wrapper is focusable; arrows
     orbit, +/- zoom, 0 returns home. Screen reader users have the
     object guide; these keys serve sighted keyboard users. */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!immersive) return;
    const controls = cameraControls.current;
    if (!controls) return;
    const step = 42;
    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        controls.orbit(-step, 0);
        break;
      case "ArrowRight":
        event.preventDefault();
        controls.orbit(step, 0);
        break;
      case "ArrowUp":
        event.preventDefault();
        controls.orbit(0, -step);
        break;
      case "ArrowDown":
        event.preventDefault();
        controls.orbit(0, step);
        break;
      case "+":
      case "=":
        event.preventDefault();
        controls.zoom(0.86);
        break;
      case "-":
        event.preventDefault();
        controls.zoom(1.16);
        break;
      case "0":
      case "Home":
        event.preventDefault();
        setSelection(null);
        setResetKey((key) => key + 1);
        break;
      default:
        break;
    }
  };

  const keyboardHint =
    "Interactive 3D world. Arrow keys orbit the view, plus and minus zoom, zero returns to the overview. Press the object guide for a keyboard-friendly list of everything here.";

  return (
    <figure
      className="relative flex h-[70svh] min-h-[26rem] w-full flex-col overflow-hidden rounded-card border border-border shadow-card sm:h-[72svh]"
      data-world-mode={mode}
    >
      <div
        className="relative h-full min-h-0 w-full"
        tabIndex={immersive ? 0 : undefined}
        role={immersive ? "group" : undefined}
        aria-roledescription={immersive ? "interactive 3D world" : undefined}
        aria-label={immersive ? keyboardHint : undefined}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          /* Focus-visible styling handled by CSS below. */
        }}
      >
        {mode === "detecting" ? <WorldLoading /> : null}

        {immersive && webgl === true ? (
          <WorldCanvas
            layout={layout}
            palette={palette}
            reducedMotion={reducedMotion}
            selection={selection}
            onSelect={handleSelect}
            cameraControls={cameraControls}
            resetKey={resetKey}
            onContextLost={() => setContextLost(true)}
            onRenderError={() => setRenderFailed(true)}
          />
        ) : null}

        {mode === "fallback" ? (
          <WorldFallback
            data={data}
            layout={layout}
            reason={fallbackReason}
            onRestore={
              webgl === true && !contextLost && !renderFailed
                ? () => setFlatPreferred(false)
                : undefined
            }
          />
        ) : null}

        {immersive && webgl === true ? (
          <WorldOverlay
            data={data}
            guideOpen={guideOpen}
            onOverview={() => {
              setSelection(null);
              setResetKey((key) => key + 1);
            }}
            onToggleGuide={() => setGuideOpen((open) => !open)}
            onToggleFlat={() => setFlatPreferred(true)}
          />
        ) : null}

        {immersive && guideOpen ? (
          <WorldGuide
            data={data}
            layout={layout}
            selection={selection}
            onSelect={handleSelect}
            onClose={() => setGuideOpen(false)}
          />
        ) : null}

        {immersive && selection ? (
          <SelectionPanel
            data={data}
            selection={selection}
            onClose={() => setSelection(null)}
            onSelect={handleSelect}
          />
        ) : null}
      </div>
      <figcaption className="sr-only">
        {data.season
          ? `Your world for the Season “${data.season.title}”. Destinations are your milestones, objects are your open steps.`
          : "Your personal world. Start a Season to give it a journey."}
      </figcaption>
    </figure>
  );
}
