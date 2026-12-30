"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { LAKE_CONSTANTS, distanceToPath, terrainHeight, valueNoise } from "../mapping";
import { WORLD_BOUNDS, WATER_LEVEL } from "../mapping";
import type { WorldPalette } from "../hooks/use-world-palette";

/**
 * Ambient environment assets (Stage 09 §5.1).
 *
 * The pieces that make the place feel inhabited rather than rendered:
 * stylised trees and rocks (instanced — one draw call each), the water
 * of the Waiting Shore, a slow-moving sky, and the homestead ring the
 * journey starts from. All placement is deterministic (same world on
 * every visit) and never collides with the path, the lake or the
 * homestead. Idle motion (drifting clouds) switches off entirely under
 * reduced-motion — the world stays, it simply rests.
 */

const LAKE_CENTER = new THREE.Vector2(
  WORLD_BOUNDS.waitingShore[0],
  WORLD_BOUNDS.waitingShore[2]
);

interface ScatterRules {
  minPathDistance: number;
  minHomesteadDistance: number;
  minLakeDistance: number;
  half: number;
  count: number;
}

function scatter(
  seedOffset: number,
  { minPathDistance, minHomesteadDistance, minLakeDistance, half, count }: ScatterRules
): Array<{ x: number; z: number; s: number; r: number }> {
  const items: Array<{ x: number; z: number; s: number; r: number }> = [];
  let attempts = 0;
  while (items.length < count && attempts < count * 24) {
    attempts += 1;
    const n1 = valueNoise(attempts * 1.37 + seedOffset, seedOffset * 2.11 + 4.2);
    const n2 = valueNoise(seedOffset + attempts * 0.73, attempts * 2.03 + seedOffset);
    const x = (n1 - 0.5) * 2 * half;
    const z = (n2 - 0.5) * 2 * half;
    const homestead = Math.hypot(x - WORLD_BOUNDS.homestead[0], z - WORLD_BOUNDS.homestead[2]);
    const lake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.y);
    if (distanceToPath(x, z) < minPathDistance) continue;
    if (homestead < minHomesteadDistance) continue;
    if (lake < minLakeDistance) continue;
    if (terrainHeight(x, z) < WATER_LEVEL + 0.4) continue; // not underwater
    const s = 0.72 + valueNoise(attempts + seedOffset * 5.3, 7.7) * 0.75;
    items.push({ x, z, s, r: valueNoise(attempts * 3.1, seedOffset) * Math.PI * 2 });
  }
  return items;
}

export function EnvironmentProps({
  palette,
  reducedMotion,
}: {
  palette: WorldPalette;
  reducedMotion: boolean;
}) {
  const trees = useMemo(
    () =>
      scatter(3.1, {
        minPathDistance: 7,
        minHomesteadDistance: 8.5,
        minLakeDistance: LAKE_CONSTANTS.radius + 3,
        half: 58,
        count: 46,
      }),
    []
  );
  const rocks = useMemo(
    () =>
      scatter(11.7, {
        minPathDistance: 4.5,
        minHomesteadDistance: 6,
        minLakeDistance: LAKE_CONSTANTS.radius + 1.6,
        half: 56,
        count: 16,
      }),
    []
  );
  const shoreRocks = useMemo(() => {
    const items: Array<{ x: number; z: number; s: number; r: number }> = [];
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * Math.PI * 2 + valueNoise(i, 2.4) * 0.5;
      const radius = LAKE_CONSTANTS.radius + 0.7;
      const x = LAKE_CENTER.x + Math.cos(angle) * radius;
      const z = LAKE_CENTER.y + Math.sin(angle) * radius;
      items.push({ x, z, s: 0.5 + valueNoise(i * 2.3, 1.1) * 0.7, r: angle });
    }
    return items;
  }, []);

  /* ── Instanced trees ─────────────────────────────────────────────── */
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const canopy2Ref = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const shoreRockRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const trunk = trunkRef.current;
    const canopy = canopyRef.current;
    const canopy2 = canopy2Ref.current;
    const rock = rockRef.current;
    const shoreRock = shoreRockRef.current;
    if (!trunk || !canopy || !canopy2 || !rock || !shoreRock) return;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const position = new THREE.Vector3();
    const color = new THREE.Color();

    trees.forEach((tree, index) => {
      const y = terrainHeight(tree.x, tree.z);
      position.set(tree.x, y, tree.z);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), tree.r);
      scale.setScalar(tree.s);

      matrix.compose(position.clone().setY(y + 0.9 * tree.s), quaternion, scale);
      trunk.setMatrixAt(index, matrix);

      matrix.compose(position.clone().setY(y + 2.4 * tree.s), quaternion, scale);
      canopy.setMatrixAt(index, matrix);

      matrix.compose(position.clone().setY(y + 3.4 * tree.s), quaternion, scale);
      canopy2.setMatrixAt(index, matrix);

      // Gentle foliage variation within the token family.
      color.set(palette.foliage).offsetHSL(0, 0, (valueNoise(index * 1.7, 9.2) - 0.5) * 0.1);
      canopy.setColorAt(index, color);
      canopy2.setColorAt(index, color);
    });

    rocks.forEach((boulder, index) => {
      const y = terrainHeight(boulder.x, boulder.z);
      position.set(boulder.x, y + 0.15 * boulder.s, boulder.z);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), boulder.r);
      scale.setScalar(boulder.s);
      matrix.compose(position, quaternion, scale);
      rock.setMatrixAt(index, matrix);
    });

    shoreRocks.forEach((rock, index) => {
      const y = Math.max(WATER_LEVEL - 0.25, terrainHeight(rock.x, rock.z));
      position.set(rock.x, y, rock.z);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rock.r);
      scale.setScalar(rock.s);
      matrix.compose(position, quaternion, scale);
      shoreRock.setMatrixAt(index, matrix);
      color.set(palette.trunk).offsetHSL(0, 0, 0.06);
      shoreRock.setColorAt(index, color);
    });

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    canopy2.instanceMatrix.needsUpdate = true;
    rock.instanceMatrix.needsUpdate = true;
    shoreRock.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    if (canopy2.instanceColor) canopy2.instanceColor.needsUpdate = true;
    if (shoreRock.instanceColor) shoreRock.instanceColor.needsUpdate = true;
  }, [trees, rocks, shoreRocks, palette]);

  /* ── Clouds: slow drift, static under reduced motion ─────────────── */
  const cloudGroup = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (reducedMotion || !cloudGroup.current) return;
    const t = state.clock.elapsedTime;
    cloudGroup.current.position.x = Math.sin(t * 0.014) * 6;
  });

  const clouds = useMemo(
    () => [
      { x: -26, z: -18, y: 22, s: 1.25 },
      { x: 22, z: -34, y: 25, s: 1.0 },
      { x: -34, z: 8, y: 24, s: 0.9 },
      { x: 30, z: 12, y: 21, s: 1.1 },
    ],
    []
  );

  return (
    <group name="environment">
      {/* Trees — trunk + two canopy tiers, one instanced mesh each */}
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 1.9, 6]} />
        <meshStandardMaterial color={palette.trunk} flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={canopyRef} args={[undefined, undefined, trees.length]} castShadow>
        <coneGeometry args={[1.45, 2.3, 7]} />
        <meshStandardMaterial color={palette.foliage} flatShading roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={canopy2Ref} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[1.0, 1.7, 7]} />
        <meshStandardMaterial color={palette.foliage} flatShading roughness={0.85} />
      </instancedMesh>

      {/* Rocks scattered on the hills */}
      <instancedMesh ref={rockRef} args={[undefined, undefined, rocks.length]}>
        <dodecahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color={palette.trunk} flatShading roughness={0.95} />
      </instancedMesh>

      {/* The Waiting Shore: calm water + ring of stones */}
      <mesh position={[LAKE_CENTER.x, WATER_LEVEL, LAKE_CENTER.y]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[LAKE_CONSTANTS.radius, 36]} />
        <meshStandardMaterial
          color={palette.water}
          transparent
          opacity={0.92}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>
      <instancedMesh ref={shoreRockRef} args={[undefined, undefined, shoreRocks.length]}>
        <dodecahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color={palette.trunk} flatShading roughness={0.95} />
      </instancedMesh>

      {/* Homestead: the stone ring the journey starts from */}
      <group position={[WORLD_BOUNDS.homestead[0], terrainHeight(WORLD_BOUNDS.homestead[0], WORLD_BOUNDS.homestead[2]), WORLD_BOUNDS.homestead[2]]}>
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.5, 2.9, 32]} />
          <meshStandardMaterial color={palette.path} roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.5, 32]} />
          <meshStandardMaterial color={palette.groundHigh} roughness={0.9} />
        </mesh>
        {/* Flag pole with a lime pennant — the camp marker */}
        <mesh position={[0, 1.6, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 3.2, 6]} />
          <meshStandardMaterial color={palette.trunk} roughness={0.8} />
        </mesh>
        <mesh position={[0.62, 2.8, 0]} rotation={[0, 0, -0.12]}>
          <boxGeometry args={[1.2, 0.55, 0.05]} />
          <meshStandardMaterial color={palette.accent} roughness={0.7} />
        </mesh>
      </group>

      {/* Clouds — flat-shaded puffs, high and slow */}
      <group ref={cloudGroup}>
        {clouds.map((cloud, index) => (
          <group key={index} position={[cloud.x, cloud.y, cloud.z]} scale={cloud.s}>
            <mesh>
              <sphereGeometry args={[1.6, 10, 8]} />
              <meshStandardMaterial color={palette.hemiSky} flatShading roughness={1} />
            </mesh>
            <mesh position={[1.5, -0.25, 0.2]}>
              <sphereGeometry args={[1.15, 10, 8]} />
              <meshStandardMaterial color={palette.hemiSky} flatShading roughness={1} />
            </mesh>
            <mesh position={[-1.4, -0.3, -0.1]}>
              <sphereGeometry args={[1.05, 10, 8]} />
              <meshStandardMaterial color={palette.hemiSky} flatShading roughness={1} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
