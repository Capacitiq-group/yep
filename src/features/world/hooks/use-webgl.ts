"use client";

import { useSyncExternalStore } from "react";

/**
 * WebGL availability (Stage 10 reliability).
 *
 * Honest feature detection via useSyncExternalStore (the codebase's
 * client-measurement convention): the probe runs once on the client,
 * caches its answer, and never mismatches hydration — the server
 * snapshot is "unknown" and the first client render resolves it. A
 * real context creation on a tiny offscreen canvas is the only check
 * that doesn't lie.
 */

const emptySubscribe = () => () => {};

let cached: boolean | null = null;

function detect(): boolean {
  if (cached !== null) return cached;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ??
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    cached = gl !== null;
    // Release the probe context immediately.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}

export function useWebGLAvailable(): boolean | null {
  return useSyncExternalStore(
    emptySubscribe,
    detect,
    () => null // server + hydration snapshot: unknown
  );
}
