/**
 * Theme model — the client-side source of truth for light/dark/system
 * theming and the reduced-motion preference.
 *
 * Architecture (cacheComponents-safe):
 *   * Public and auth pages stay statically prerendered; the resolved
 *     theme is applied BEFORE first paint by `themeScript` (inline,
 *     reads localStorage, sets data-attributes on <html>).
 *   * Signed-in users get their account preference (user_preferences
 *     table, Stage 02) synced into localStorage when the application
 *     shell renders — see SyncAccountPreferences.
 *   * CSS tokens live in globals.css keyed off [data-theme] and
 *     [data-motion]; no React re-render is needed for a repaint.
 *
 * This module is deliberately DOM-free at import time so vitest can
 * exercise the pure helpers.
 */

export const THEME_STORAGE_KEY = "yep-theme";
export const MOTION_STORAGE_KEY = "yep-reduced-motion";
export const DENSITY_STORAGE_KEY = "yep-density";

export const themePreferences = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof themePreferences)[number];
export type ResolvedTheme = "light" | "dark";

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    typeof value === "string" &&
    (themePreferences as readonly string[]).includes(value)
  );
}

/**
 * Resolve a preference against the OS setting. "system" follows the
 * media query; explicit choices win outright.
 */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return preference;
}

/** Apply the resolved theme to the document root (client only). */
export function applyTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  const resolved = resolveTheme(preference, systemPrefersDark);
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

/** Apply the in-app reduced-motion preference to the document root. */
export function applyReducedMotion(reduced: boolean): void {
  if (reduced) {
    document.documentElement.dataset.motion = "reduced";
  } else {
    delete document.documentElement.dataset.motion;
  }
}

/**
 * Apply the content-density preference to the document root. The
 * compact value drives shared spacing rules in globals.css; spacious
 * is the default and clears the attribute entirely.
 */
export function applyDensity(density: "spacious" | "compact"): void {
  if (density === "compact") {
    document.documentElement.dataset.density = "compact";
  } else {
    delete document.documentElement.dataset.density;
  }
}

/**
 * Inline, no-dependency bootstrap script injected in the root layout.
 * It runs before first paint so there is no flash of the wrong theme:
 * reads the persisted preference (falling back to the OS setting),
 * sets data-theme on <html>, and applies the reduced-motion attribute.
 */
export const themeBootstrapScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY
)});if(t!=="light"&&t!=="dark"&&t!=="system"){t="system"}var d=window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=(t==="system"?(d?"dark":"light"):t);if(localStorage.getItem(${JSON.stringify(
  MOTION_STORAGE_KEY
)})==="true"){document.documentElement.dataset.motion="reduced"}if(localStorage.getItem(${JSON.stringify(
  DENSITY_STORAGE_KEY
)})==="compact"){document.documentElement.dataset.density="compact"}}catch(e){}})();`;
