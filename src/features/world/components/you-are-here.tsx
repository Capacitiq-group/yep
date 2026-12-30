"use client";

import { useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import type { YouAreHere as HereData } from "../types";
import type { WorldPalette } from "../hooks/use-world-palette";

/**
 * "You are here" (Stage 09 §5.2).
 *
 * A warm marker that hovers over the user's honest current position:
 * the next open step (earliest due, then priority), or the next
 * milestone when nothing is due, or the path's end when every
 * destination has been reached, or the homestead when the journey
 * hasn't begun. The marker NEVER runs ahead of the records — being
 * "home" because nothing is open yet is a true statement, not a
 * failure.
 *
 * When the position IS a real object (activity/milestone), tapping the
 * marker selects that object. When it is a rest state (home/summit),
 * the marker is information only.
 */

interface YouAreHereMarkerProps {
  here: HereData;
  palette: WorldPalette;
  reducedMotion: boolean;
  onSelect: (targetType: "activity" | "milestone", targetId: string) => void;
}

const TAP_THRESHOLD = 7;

export function YouAreHereMarker({ here, palette, reducedMotion, onSelect }: YouAreHereMarkerProps) {
  const floater = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (reducedMotion || !floater.current) return;
    floater.current.position.y = 1.45 + Math.sin(state.clock.elapsedTime * 1.6) * 0.16;
  });

  const interactive = here.targetId !== null && here.targetType !== null;
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!interactive || !here.targetType || !here.targetId) return;
    event.stopPropagation();
    if (event.delta > TAP_THRESHOLD) return;
    onSelect(here.targetType, here.targetId);
  };

  const markerColor = palette.accentStrong;

  return (
    <group position={here.worldPosition} name="you-are-here">
      {/* Ground ring — visible in both themes, never animated */}
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 1.18, 32]} />
        <meshBasicMaterial color={markerColor} side={THREE.DoubleSide} />
      </mesh>

      {/* Floating marker cone — points down at where you are */}
      <group ref={floater} position={[0, reducedMotion ? 1.45 : 1.45, 0]}>
        <mesh onClick={handleClick} onPointerOver={() => {
          if (!interactive) return;
          document.body.style.cursor = "pointer";
        }} onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}>
          <coneGeometry args={[0.34, 0.62, 4]} />
          <meshStandardMaterial
            color={markerColor}
            flatShading
            roughness={0.5}
            emissive={markerColor}
            emissiveIntensity={0.25}
          />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshStandardMaterial color={palette.accent} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}
