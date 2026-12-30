"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Camera } from "three";
import { MathUtils, Vector3 } from "three";

/**
 * Camera rig (Stage 09 §6).
 *
 * A deliberately constrained orbit: rotate, zoom, focus — no free pan,
 * no roll, no way to get lost. Every parameter is clamped, every
 * transition eases toward a desired state, and reduced-motion jumps
 * instantly instead of animating. The rig never fights pointer
 * selection: meshes distinguish real taps from drags via R3F's
 * pointer-delta, so rotating past an object never selects it.
 *
 * Imperative nudges (keyboard, overlay buttons) arrive through
 * `controls` — filled on mount, used by the accessible wrapper.
 */

export interface WorldCameraControls {
  /** Orbit by screen deltas (pixels). */
  orbit(dx: number, dy: number): void;
  /** Zoom by a multiplicative factor (<1 in, >1 out). */
  zoom(factor: number): void;
  /** Return to the guided overview. */
  reset(): void;
}

interface CameraRigProps {
  controlsRef: React.RefObject<WorldCameraControls | null>;
  /** World position to frame, or null for the overview. */
  focus: [number, number, number] | null;
  /** Bump to glide back to the guided overview. */
  resetKey: number;
  reducedMotion: boolean;
}

/** Guided overview: a calm vantage looking up the path. */
const OVERVIEW = {
  target: new Vector3(0, 1.2, -8),
  radius: 36,
  phi: 1.02, // polar angle from up — slightly elevated
  theta: 0, // azimuth — camera rests south of the target
};

const MIN_PHI = 0.34;
const MAX_PHI = 1.4;
const MIN_RADIUS = 9;
const MAX_RADIUS = 58;

const ROTATE_SPEED = 0.0042;
const WHEEL_SPEED = 0.0011;
const DAMP_LAMBDA = 7.5;

const FOCUS_RADIUS = 13;
const FOCUS_PHI = 1.12;

interface Spherical {
  target: Vector3;
  radius: number;
  phi: number;
  theta: number;
}

function clampSpherical(state: Spherical): void {
  state.phi = MathUtils.clamp(state.phi, MIN_PHI, MAX_PHI);
  state.radius = MathUtils.clamp(state.radius, MIN_RADIUS, MAX_RADIUS);
  state.target.x = MathUtils.clamp(state.target.x, -30, 30);
  state.target.z = MathUtils.clamp(state.target.z, -60, 40);
  state.target.y = MathUtils.clamp(state.target.y, 0, 6);
}

function applyToCamera(state: Spherical, camera: Camera): void {
  const offset = new Vector3(
    state.radius * Math.sin(state.phi) * Math.sin(state.theta),
    state.radius * Math.cos(state.phi),
    state.radius * Math.sin(state.phi) * Math.cos(state.theta)
  );
  camera.position.copy(state.target).add(offset);
  camera.lookAt(state.target);
}

export function CameraRig({ controlsRef, focus, resetKey, reducedMotion }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);

  const desired = useRef<Spherical>({
    target: OVERVIEW.target.clone(),
    radius: OVERVIEW.radius,
    phi: OVERVIEW.phi,
    theta: OVERVIEW.theta,
  });
  const current = useRef<Spherical>({
    target: OVERVIEW.target.clone(),
    radius: OVERVIEW.radius,
    phi: OVERVIEW.phi,
    theta: OVERVIEW.theta,
  });
  const reduced = useRef(reducedMotion);

  useEffect(() => {
    reduced.current = reducedMotion;
  }, [reducedMotion]);

  /* ── Pointer input on the canvas element ─────────────────────────── */
  useEffect(() => {
    const dom = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchBase: number | null = null;
    let pinchRadiusBase: number | null = null;

    const onPointerDown = (event: PointerEvent) => {
      if (!event.isPrimary && pointers.size === 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchBase = Math.hypot(a.x - b.x, a.y - b.y);
        pinchRadiusBase = desired.current.radius;
      }
      dom.setPointerCapture?.(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const dx = event.clientX - previous.x;
      const dy = event.clientY - previous.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.size === 1) {
        desired.current.theta -= dx * ROTATE_SPEED;
        desired.current.phi -= dy * ROTATE_SPEED;
        clampSpherical(desired.current);
      } else if (pointers.size === 2 && pinchBase !== null && pinchRadiusBase !== null) {
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance > 0) {
          desired.current.radius = MathUtils.clamp(
            pinchRadiusBase * (pinchBase / distance),
            MIN_RADIUS,
            MAX_RADIUS
          );
        }
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) {
        pinchBase = null;
        pinchRadiusBase = null;
      }
      dom.releasePointerCapture?.(event.pointerId);
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      desired.current.radius = MathUtils.clamp(
        desired.current.radius * (1 + event.deltaY * WHEEL_SPEED),
        MIN_RADIUS,
        MAX_RADIUS
      );
    };

    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointermove", onPointerMove);
    dom.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("pointercancel", onPointerUp);
    dom.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("pointercancel", onPointerUp);
      dom.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  /* ── Imperative controls (keyboard + overlay) ────────────────────── */
  useEffect(() => {
    controlsRef.current = {
      orbit(dx, dy) {
        desired.current.theta -= dx * ROTATE_SPEED;
        desired.current.phi -= dy * ROTATE_SPEED;
        clampSpherical(desired.current);
      },
      zoom(factor) {
        desired.current.radius = MathUtils.clamp(
          desired.current.radius * factor,
          MIN_RADIUS,
          MAX_RADIUS
        );
      },
      reset() {
        desired.current.target.copy(OVERVIEW.target);
        desired.current.radius = OVERVIEW.radius;
        desired.current.phi = OVERVIEW.phi;
        desired.current.theta = OVERVIEW.theta;
      },
    };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef]);

  /* ── Focus transitions ───────────────────────────────────────────── */
  useEffect(() => {
    if (focus) {
      desired.current.target.set(focus[0], Math.max(0.6, focus[1] + 1.1), focus[2]);
      desired.current.radius = Math.min(desired.current.radius, FOCUS_RADIUS);
      desired.current.phi = FOCUS_PHI;
    }
    // A null focus deliberately keeps the current view: returning to
    // the overview is an explicit action (Overview control), never a
    // yank-the-camera surprise.
  }, [focus]);

  useEffect(() => {
    if (resetKey > 0) {
      desired.current.target.copy(OVERVIEW.target);
      desired.current.radius = OVERVIEW.radius;
      desired.current.phi = OVERVIEW.phi;
      desired.current.theta = OVERVIEW.theta;
    }
  }, [resetKey]);

  /* ── Frame update: ease current toward desired ───────────────────── */
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    if (reduced.current) {
      current.current.target.copy(desired.current.target);
      current.current.radius = desired.current.radius;
      current.current.phi = desired.current.phi;
      current.current.theta = desired.current.theta;
    } else {
      const alpha = 1 - Math.exp(-DAMP_LAMBDA * dt);
      current.current.target.lerp(desired.current.target, alpha);
      current.current.radius = MathUtils.lerp(current.current.radius, desired.current.radius, alpha);
      current.current.phi = MathUtils.lerp(current.current.phi, desired.current.phi, alpha);
      current.current.theta = MathUtils.lerp(current.current.theta, desired.current.theta, alpha);
    }
    applyToCamera(current.current, camera);
  });

  return null;
}

/** Initial camera pose matching the overview, used by the Canvas prop. */
export const INITIAL_CAMERA_POSITION: [number, number, number] = [
  OVERVIEW.target.x + OVERVIEW.radius * Math.sin(OVERVIEW.phi) * Math.sin(OVERVIEW.theta),
  OVERVIEW.target.y + OVERVIEW.radius * Math.cos(OVERVIEW.phi),
  OVERVIEW.target.z + OVERVIEW.radius * Math.sin(OVERVIEW.phi) * Math.cos(OVERVIEW.theta),
];
