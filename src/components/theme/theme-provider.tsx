"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  MOTION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  applyReducedMotion,
  applyTheme,
  isThemePreference,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

/**
 * Client theme context. Hydration-safe: values are initialised lazily
 * from storage (falling back to the system), so no setState-in-effect
 * cascades occur. The inline bootstrap script in the root layout has
 * already painted the correct data-theme before React runs at all.
 */

interface ThemeContextValue {
  /** Stored preference: system, light or dark. */
  preference: ThemePreference;
  /** The theme actually painted right now. */
  resolvedTheme: ResolvedTheme;
  /** Update the preference; persists to localStorage immediately. */
  setPreference: (preference: ThemePreference) => void;
  /** In-app reduced-motion preference (mirrors prefers-reduced-motion). */
  reducedMotion: boolean;
  setReducedMotion: (reduced: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function readStoredReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(MOTION_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function readSystemDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const [systemDark, setSystemDark] = useState<boolean>(readSystemDark);
  const [reducedMotion, setReducedMotionState] = useState<boolean>(readStoredReducedMotion);

  // Follow OS changes while the preference is "system" (external system
  // subscription — callback state updates are the sanctioned pattern).
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Keep the document attributes in sync with the context values.
  // (DOM writes only — no React state changes here.)
  useEffect(() => {
    applyTheme(preference, systemDark);
  }, [preference, systemDark]);

  useEffect(() => {
    applyReducedMotion(reducedMotion);
  }, [reducedMotion]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable — the in-session state still applies.
    }
  }, []);

  const setReducedMotion = useCallback((reduced: boolean) => {
    setReducedMotionState(reduced);
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, reduced ? "true" : "false");
    } catch {
      // Storage unavailable — the in-session state still applies.
    }
  }, []);

  const resolvedTheme = useMemo(
    () => resolveTheme(preference, systemDark),
    [preference, systemDark]
  );

  const value = useMemo(
    () => ({
      preference,
      resolvedTheme,
      setPreference,
      reducedMotion,
      setReducedMotion,
    }),
    [preference, resolvedTheme, setPreference, reducedMotion, setReducedMotion]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return context;
}
