"use client";

import { useEffect } from "react";

import type { WorldLayout } from "../types";
import type { WorldPalette } from "../hooks/use-world-palette";
import { ActivityMarker } from "./activity-marker";
import { CameraRig, type WorldCameraControls } from "./camera-rig";
import { EnvironmentProps } from "./environment-props";
import { MilestoneBeacon } from "./milestone-beacon";
import { SeasonPath } from "./season-path";
import { Terrain } from "./terrain";
import { YouAreHereMarker } from "./you-are-here";

/**
 * Scene composition (Stage 09 §9).
 *
 * Pure assembly: lights and atmosphere, then the shared environment,
 * then the data-driven layer (path, beacons, waymarkers, you-are-here)
 * derived from the layout. Every object selects through the same
 * `onSelect` path so 3D picking, the keyboard guide and the fallback
 * view all behave identically.
 */

export type Selection = { type: "activity" | "milestone"; id: string } | null;

interface WorldSceneProps {
  layout: WorldLayout;
  palette: WorldPalette;
  reducedMotion: boolean;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  cameraControls: React.RefObject<WorldCameraControls | null>;
  resetKey: number;
}

export function WorldScene({
  layout,
  palette,
  reducedMotion,
  selection,
  onSelect,
  cameraControls,
  resetKey,
}: WorldSceneProps) {
  /* Clear the hover cursor if the scene unmounts mid-hover. */
  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  return (
    <>
      {/* Atmosphere — token-driven, theme-aware */}
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.fog, palette.fogNear, palette.fogFar]} />
      <hemisphereLight
        args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]}
      />
      <directionalLight
        position={[34, 42, 22]}
        intensity={palette.sunIntensity}
        color={palette.sun}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={5}
        shadow-camera-far={140}
        shadow-bias={-0.0004}
      />

      <CameraRig
        controlsRef={cameraControls}
        reducedMotion={reducedMotion}
        resetKey={resetKey}
        focus={
          selection
            ? (selection.type === "activity"
                ? layout.activities.find((a) => a.id === selection.id)?.worldPosition
                : layout.milestones.find((m) => m.id === selection.id)?.worldPosition) ?? null
            : null
        }
      />

      {/* The place itself */}
      <Terrain palette={palette} />
      <SeasonPath points={layout.pathPoints} palette={palette} visible={layout.hasSeason} />
      <EnvironmentProps palette={palette} reducedMotion={reducedMotion} />

      {/* The journey — only what the records say exists */}
      {layout.milestones.map((milestone) => (
        <MilestoneBeacon
          key={milestone.id}
          milestone={milestone}
          palette={palette}
          selected={selection?.type === "milestone" && selection.id === milestone.id}
          reducedMotion={reducedMotion}
          onSelect={(id) => onSelect({ type: "milestone", id })}
        />
      ))}
      {layout.activities.map((activity) => (
        <ActivityMarker
          key={activity.id}
          activity={activity}
          palette={palette}
          selected={selection?.type === "activity" && selection.id === activity.id}
          onSelect={(id) => onSelect({ type: "activity", id })}
        />
      ))}

      {layout.youAreHere ? (
        <YouAreHereMarker
          here={layout.youAreHere}
          palette={palette}
          reducedMotion={reducedMotion}
          onSelect={(targetType, targetId) => onSelect({ type: targetType, id: targetId })}
        />
      ) : null}
    </>
  );
}

/** Renderer defaults that keep brand colours true (R3F defaults to ACES filmic tone mapping, which desaturates the palette). */
export const SCENE_GL_DEFAULTS = {
  antialias: true,
  powerPreference: "high-performance" as const,
};
