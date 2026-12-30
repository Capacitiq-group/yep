"use client";

import { useMemo } from "react";
import * as THREE from "three";

import type { WorldPalette } from "../hooks/use-world-palette";

/**
 * The Season path (Stage 09 §5.1/§5.4).
 *
 * A hand-laid ribbon that follows the shared height function, winding
 * from the homestead past every milestone slot. It exists only when a
 * Season is in motion — the road IS the Season. Built as a triangle
 * strip over the layout's sampled polyline (no curve dependencies, no
 * textures), lifted a hair above the terrain with polygon offset so it
 * never z-fights.
 */

interface SeasonPathProps {
  points: Array<[number, number, number]>;
  palette: WorldPalette;
  /** Hidden while the world rests (no active Season). */
  visible: boolean;
}

const WIDTH = 1.9;

export function SeasonPath({ points, palette, visible }: SeasonPathProps) {
  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    const vertices: number[] = [];
    const indices: number[] = [];

    const current = new THREE.Vector3();
    const previous = new THREE.Vector3();
    const next = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < points.length; i += 1) {
      current.set(points[i][0], points[i][1], points[i][2]);
      previous.set(points[Math.max(0, i - 1)][0], points[Math.max(0, i - 1)][1], points[Math.max(0, i - 1)][2]);
      next.set(points[Math.min(points.length - 1, i + 1)][0], points[Math.min(points.length - 1, i + 1)][1], points[Math.min(points.length - 1, i + 1)][2]);

      tangent.subVectors(next, previous).normalize();
      normal.crossVectors(up, tangent).normalize().multiplyScalar(WIDTH / 2);

      vertices.push(
        current.x - normal.x, current.y + 0.09, current.z - normal.z,
        current.x + normal.x, current.y + 0.09, current.z + normal.z
      );
      if (i < points.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }, [points]);

  if (!geometry || !visible) return null;

  return (
    <mesh geometry={geometry} name="season-path" receiveShadow>
      <meshStandardMaterial
        color={palette.path}
        roughness={0.92}
        metalness={0}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-1}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
