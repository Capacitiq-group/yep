"use client";

import { Component, type ReactNode, useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";

import type { WorldCameraControls } from "./camera-rig";
import { WorldScene, type Selection } from "./world-scene";
import type { WorldPalette } from "../hooks/use-world-palette";
import type { WorldLayout } from "../types";

/**
 * Render provider (Stage 09 §9/§10).
 *
 * The only place a WebGL canvas is created. Reliability duties live
 * here: client-only mounting (via the dynamic import in the
 * experience), DPR capped for ordinary devices, brand-true colour
 * output (no filmic tone mapping), and the WebGL-context-lost handoff
 * to the functional fallback. A React error boundary catches anything
 * the renderer throws so a failed world can never break the page.
 */

interface WorldCanvasProps {
  layout: WorldLayout;
  palette: WorldPalette;
  reducedMotion: boolean;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  cameraControls: React.RefObject<WorldCameraControls | null>;
  resetKey: number;
  onContextLost: () => void;
  onRenderError: () => void;
}

export default function WorldCanvas({
  layout,
  palette,
  reducedMotion,
  selection,
  onSelect,
  cameraControls,
  resetKey,
  onContextLost,
  onRenderError,
}: WorldCanvasProps) {
  return (
    <CanvasErrorBoundary onError={onRenderError}>
      <Canvas
        dpr={[1, 1.75]}
        shadows
        gl={{
          antialias: true,
          powerPreference: "high-performance",
        }}
        camera={{ fov: 42, near: 0.5, far: 420 }}
        onCreated={({ gl }) => {
          // Keep the brand palette true — R3F defaults to ACES filmic,
          // which desaturates the lemon-lime accent. Shadow type set
          // explicitly: three r188 removed PCFSoftShadowMap.
          gl.toneMapping = THREE.NoToneMapping;
          gl.shadowMap.type = THREE.PCFShadowMap;
        }}
      >
        <ContextLossGuard onLost={onContextLost} />
        <WorldScene
          layout={layout}
          palette={palette}
          reducedMotion={reducedMotion}
          selection={selection}
          onSelect={onSelect}
          cameraControls={cameraControls}
          resetKey={resetKey}
        />
      </Canvas>
    </CanvasErrorBoundary>
  );
}

interface ErrorBoundaryProps {
  onError: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  failed: boolean;
}

/**
 * Watches for real WebGL context loss while the canvas is alive. The
 * listener is removed on unmount, so the context destruction that
 * happens when the user switches away from 3D is NOT mistaken for an
 * outage — only a genuine mid-session loss hands over to fallback.
 */
function ContextLossGuard({ onLost }: { onLost: () => void }) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const dom = gl.domElement;
    const handler = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    dom.addEventListener("webglcontextlost", handler);
    return () => dom.removeEventListener("webglcontextlost", handler);
  }, [gl, onLost]);

  return null;
}

/** Turns any renderer failure into a clean fallback handoff. */
class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
