"use client";

import { useMemo } from "react";
import * as THREE from "three";

import { TERRAIN_SIZE, terrainHeight } from "../mapping";
import type { WorldPalette } from "../hooks/use-world-palette";

/**
 * The ground of the world (Stage 09 §5.1).
 *
 * One displaced plane whose heights come from the shared deterministic
 * height function in the mapping layer — the same function the path
 * ribbon and every object sample, so the terrain, the road and the
 * objects always agree. Height-based vertex colours give a painterly,
 * art-directed read (plateau → plain → dip) with zero textures, which
 * keeps the scene cheap on ordinary devices.
 */

const SEGMENTS = 108;

export function Terrain({ palette }: { palette: WorldPalette }) {
  const geometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEGMENTS, SEGMENTS);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(position.count * 3);

    const low = new THREE.Color(palette.groundLow);
    const base = new THREE.Color(palette.ground);
    const high = new THREE.Color(palette.groundHigh);
    const mixed = new THREE.Color();

    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const height = terrainHeight(x, z);
      position.setY(i, height);

      // Blend low → base → high by height for soft, stylised relief.
      if (height < 0.4) {
        mixed.copy(low).lerp(base, THREE.MathUtils.clamp(height / 0.4, 0, 1));
      } else {
        mixed.copy(base).lerp(high, THREE.MathUtils.clamp((height - 0.4) / 2.6, 0, 1));
      }
      colors[i * 3] = mixed.r;
      colors[i * 3 + 1] = mixed.g;
      colors[i * 3 + 2] = mixed.b;
    }

    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, [palette]);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.95,
        metalness: 0,
      }),
    []
  );

  return (
    <mesh
      geometry={geometry}
      material={material}
      receiveShadow
      name="terrain"
    />
  );
}
