"use client";

import { useSyncExternalStore } from "react";

/**
 * Scene palette (Stage 09).
 *
 * The 3D world consumes the SAME design tokens as every other Yep
 * surface: brand colours are read live from the CSS custom properties
 * in `globals.css` (the single source of truth) rather than duplicated
 * as hardcoded hex values in materials. The palette re-resolves when
 * the theme attribute on <html> flips (system preference included), so
 * the world stays light in the light theme and rests on the deep-green
 * foundation in dark mode — no theme branching inside the scene code.
 *
 * Measured through useSyncExternalStore (the codebase's
 * client-measurement convention): getSnapshot caches by theme key so
 * references stay stable across renders, and a MutationObserver on the
 * theme attribute is the only subscription.
 */

export interface WorldPalette {
  /** Sky / page background (light: off-white, dark: deep green night). */
  sky: string;
  /** Fog tint — a close relative of the sky. */
  fog: string;
  /** Grass / terrain base tone (token-derived, not a new colour). */
  ground: string;
  /** Terrain highlight tone for slope tops. */
  groundHigh: string;
  /** Terrain low tone for dips and shade. */
  groundLow: string;
  /** The path ribbon. */
  path: string;
  /** Water of the Waiting Shore. */
  water: string;
  /** Foliage (trees) — positive family. */
  foliage: string;
  /** Trunk / rock family — muted ink. */
  trunk: string;
  /** Lemon-lime accent (beacons of the "next" milestone, today ring). */
  accent: string;
  /** Deep readable green (light-theme accent text family). */
  accentStrong: string;
  /** Ink — dark text/objects on light ground. */
  ink: string;
  /** Secondary ink for quieter objects. */
  inkSecondary: string;
  /** Border family for outlines and quiet objects. */
  border: string;
  /** Progress green for reached milestones. */
  positive: string;
  /** Calm warning for slipped dates (never shame). */
  warning: string;
  /** Info/sky family for waiting. */
  info: string;
  /** Sunlight colour and intensity (day vs deep-green evening). */
  sun: string;
  sunIntensity: number;
  /** Hemisphere sky/ground light. */
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  /** Fog distance (dark theme closes in slightly). */
  fogNear: number;
  fogFar: number;
}

const LIGHT: WorldPalette = {
  sky: "#efefef",
  fog: "#efefef",
  // Terrain tones are documented tints of the brand deep green
  // (#203627 family — see ADR-0005's "tints and shades" rule), not new
  // brand colours; the UI itself keeps consuming tokens exclusively.
  ground: "#c7dcbc",
  groundHigh: "#dde9d3",
  groundLow: "#9dbb95",
  path: "#aeb49f",
  water: "#9dc4d5",
  foliage: "#3f6e52",
  trunk: "#54655a",
  accent: "#e8ff40",
  accentStrong: "#1e4630",
  ink: "#203627",
  inkSecondary: "#44554a",
  border: "#d5dbd6",
  positive: "#146c43",
  warning: "#825a00",
  info: "#2f6b84",
  sun: "#fff2d9",
  // Physical lighting (three r155+): Lambert divides irradiance by π,
  // so intensities live on a π-scale to hit the intended tones.
  sunIntensity: 3.0,
  hemiSky: "#e2eef3",
  hemiGround: "#b7c9ad",
  hemiIntensity: 1.4,
  fogNear: 55,
  fogFar: 175,
};

const DARK: WorldPalette = {
  sky: "#182420",
  fog: "#182420",
  ground: "#24382b",
  groundHigh: "#2e4534",
  groundLow: "#1c2d22",
  path: "#344a3a",
  water: "#1d323b",
  foliage: "#2e5238",
  trunk: "#3a4f40",
  accent: "#e8ff40",
  accentStrong: "#e8ff40",
  ink: "#efefef",
  inkSecondary: "#c1cdc3",
  border: "#344a3a",
  positive: "#4fc48c",
  warning: "#e2c368",
  info: "#9dc4d5",
  sun: "#e8e7d4",
  sunIntensity: 2.2,
  hemiSky: "#1d3038",
  hemiGround: "#1b2c23",
  hemiIntensity: 1.0,
  fogNear: 44,
  fogFar: 140,
};

const TOKEN_NAMES = [
  "--canvas",
  "--sky",
  "--accent",
  "--accent-strong",
  "--ink",
  "--ink-secondary",
  "--positive",
  "--warning",
  "--info",
] as const;

function measure(dark: boolean): WorldPalette {
  const base = dark ? DARK : LIGHT;
  try {
    const style = getComputedStyle(document.documentElement);
    const tokens = Object.fromEntries(
      TOKEN_NAMES.map((name) => [name, style.getPropertyValue(name).trim()])
    ) as Record<(typeof TOKEN_NAMES)[number], string>;

    return {
      ...base,
      sky: tokens["--canvas"] || base.sky,
      fog: tokens["--canvas"] || base.fog,
      water: tokens["--sky"] || base.water,
      accent: tokens["--accent"] || base.accent,
      accentStrong: tokens["--accent-strong"] || base.accentStrong,
      ink: tokens["--ink"] || base.ink,
      inkSecondary: tokens["--ink-secondary"] || base.inkSecondary,
      positive: tokens["--positive"] || base.positive,
      warning: tokens["--warning"] || base.warning,
      info: tokens["--info"] || base.info,
    };
  } catch {
    return base;
  }
}

/* ── External store: theme attribute is the state ───────────────────── */

let cache: { key: string; palette: WorldPalette } | null = null;

function themeKey(): string {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") ?? "light";
}

function getSnapshot(): WorldPalette {
  const key = themeKey();
  if (cache?.key === key) return cache.palette;
  const palette = measure(key === "dark");
  cache = { key, palette };
  return palette;
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

function getServerSnapshot(): WorldPalette {
  // The canvas is client-only (dynamic import), so the server value is
  // never actually rendered — the light brand palette is the safe echo.
  return LIGHT;
}

export function useWorldPalette(): WorldPalette {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
