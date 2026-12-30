"use client";

import { useRef, useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

import type { ActivityVisualState } from "../types";
import type { WorldPalette } from "../hooks/use-world-palette";

/**
 * An activity as an object in the world (Stage 09 §5.3).
 *
 * Open activities are small waymarkers beside the path: a smooth stone
 * on a plinth, sized honestly by priority, coloured only by real
 * state — lime when it matters today, a calm warning when its date
 * slipped, sky-blue while it rests at the Waiting Shore, quiet stone
 * for the road ahead. Selecting one opens the contextual panel wired
 * to the REAL activity system (outcomes, Detour, Waiting Room) — the
 * stone is an entry point, never a separate store.
 */

interface ActivityMarkerProps {
  activity: {
    id: string;
    title: string;
    status: "todo" | "waiting";
    dueDate: string | null;
    priority: "low" | "normal" | "high";
    visual: ActivityVisualState;
    worldPosition: [number, number, number];
  };
  palette: WorldPalette;
  selected: boolean;
  onSelect: (id: string) => void;
}

const TAP_THRESHOLD = 7;

function visualColors(visual: ActivityVisualState, palette: WorldPalette): { stone: string; plinth: string } {
  switch (visual) {
    case "today":
      return { stone: palette.accent, plinth: palette.groundHigh };
    case "overdue":
      return { stone: palette.warning, plinth: palette.groundHigh };
    case "waiting":
      return { stone: palette.info, plinth: palette.groundHigh };
    case "upcoming":
      return { stone: palette.inkSecondary, plinth: palette.border };
    case "someday":
      return { stone: palette.trunk, plinth: palette.border };
  }
}

export function ActivityMarker({ activity, palette, selected, onSelect }: ActivityMarkerProps) {
  const [hovered, setHovered] = useState(false);
  const group = useRef<THREE.Group>(null);

  const { stone, plinth } = visualColors(activity.visual, palette);
  const size = activity.priority === "high" ? 1.18 : activity.priority === "low" ? 0.86 : 1;

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > TAP_THRESHOLD) return;
    onSelect(activity.id);
  };

  return (
    <group
      ref={group}
      position={activity.worldPosition}
      scale={hovered ? size * 1.08 : size}
      onClick={handleClick}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
      name={`activity-${activity.id}`}
    >
      {/* Plinth */}
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.52, 0.62, 0.36, 7]} />
        <meshStandardMaterial color={plinth} flatShading roughness={0.95} />
      </mesh>

      {/* The stone — flattened sphere, stylised */}
      <mesh position={[0, 0.62, 0]} scale={[1, 0.72, 1]} castShadow>
        <sphereGeometry args={[0.42, 9, 7]} />
        <meshStandardMaterial
          color={stone}
          flatShading
          roughness={0.55}
          emissive={stone}
          emissiveIntensity={activity.visual === "today" ? 0.22 : activity.visual === "waiting" ? 0.12 : 0}
        />
      </mesh>

      {/* Waiting objects rest lower — visibly set down, not failing */}
      {activity.status === "waiting" ? (
        <mesh position={[0, 0.24, 0]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.3, 8, 6]} />
          <meshStandardMaterial color={stone} flatShading roughness={0.7} />
        </mesh>
      ) : null}

      {/* Selection ring */}
      {selected ? (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.88, 28]} />
          <meshBasicMaterial color={palette.accent} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
    </group>
  );
}
