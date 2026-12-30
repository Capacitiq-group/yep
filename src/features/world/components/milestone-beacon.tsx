"use client";

import { useRef, useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import type { MilestoneVisualState } from "../types";
import type { WorldPalette } from "../hooks/use-world-palette";

/**
 * A milestone as a destination (Stage 09 §5.4).
 *
 * Landmarks along the season path: a stone base, a pole and a banner
 * crystal whose look comes ONLY from the real record — reached
 * destinations glow with the progress green and stand finished, the
 * next destination wears the lemon-lime accent and breathes gently,
 * later ones wait quietly ahead. A paused or waiting Season is never
 * shown as complete: the world simply never renders non-active
 * Seasons (see the server service), and "ahead" beacons never imply
 * arrival.
 */

interface MilestoneBeaconProps {
  milestone: {
    id: string;
    title: string;
    status: "active" | "completed";
    targetDate: string | null;
    visual: MilestoneVisualState;
    worldPosition: [number, number, number];
  };
  palette: WorldPalette;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
}

/** Real taps only — R3F's pointer delta separates clicks from drags. */
const TAP_THRESHOLD = 7;

export function MilestoneBeacon({ milestone, palette, selected, reducedMotion, onSelect }: MilestoneBeaconProps) {
  const [hovered, setHovered] = useState(false);
  const group = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Mesh>(null);

  const colors =
    milestone.visual === "reached"
      ? { crystal: palette.positive, banner: palette.positive, base: palette.groundHigh }
      : milestone.visual === "next"
        ? { crystal: palette.accent, banner: palette.accent, base: palette.groundHigh }
        : { crystal: palette.inkSecondary, banner: palette.border, base: palette.groundHigh };

  useFrame((state) => {
    if (reducedMotion || !pulse.current) return;
    if (milestone.visual !== "next" || selected) return;
    const t = (state.clock.elapsedTime % 2.6) / 2.6;
    const scale = 1 + t * 0.85;
    pulse.current.scale.setScalar(scale);
    const material = pulse.current.material as THREE.MeshBasicMaterial;
    material.opacity = 0.34 * (1 - t);
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > TAP_THRESHOLD) return; // a drag, not a selection
    onSelect(milestone.id);
  };

  const scale = hovered ? 1.05 : 1;

  return (
    <group
      ref={group}
      position={milestone.worldPosition}
      scale={scale}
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
      name={`milestone-${milestone.id}`}
    >
      {/* Stone base */}
      <mesh position={[0, 0.32, 0]} castShadow>
        <cylinderGeometry args={[0.95, 1.15, 0.64, 7]} />
        <meshStandardMaterial color={colors.base} flatShading roughness={0.95} />
      </mesh>

      {/* Pole */}
      <mesh position={[0, 1.75, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 2.4, 6]} />
        <meshStandardMaterial color={palette.trunk} roughness={0.8} />
      </mesh>

      {/* Banner crystal — the destination itself */}
      <mesh position={[0, 3.15, 0]} castShadow>
        <octahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial
          color={colors.crystal}
          flatShading
          roughness={0.45}
          metalness={0.1}
          emissive={colors.crystal}
          emissiveIntensity={milestone.visual === "next" ? 0.35 : milestone.visual === "reached" ? 0.18 : 0}
        />
      </mesh>

      {/* Banner flag — down when ahead, up when reached or next */}
      <mesh
        position={[0.5, milestone.visual === "ahead" ? 2.35 : 2.75, 0]}
        rotation={[0, 0, milestone.visual === "ahead" ? 0.5 : -0.08]}
      >
        <boxGeometry args={[0.95, 0.5, 0.04]} />
        <meshStandardMaterial color={colors.banner} roughness={0.7} />
      </mesh>

      {/* Breathing ring for the next destination (motion-safe only) */}
      {milestone.visual === "next" && !reducedMotion ? (
        <mesh ref={pulse} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.35, 1.6, 32]} />
          <meshBasicMaterial color={palette.accent} transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      ) : null}

      {/* Static selection ring (always honest, motion-free) */}
      {selected ? (
        <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.5, 1.72, 32]} />
          <meshBasicMaterial color={palette.accent} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
    </group>
  );
}
