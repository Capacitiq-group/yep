"use client";

import { useEffect, useRef } from "react";

import { useTheme } from "@/components/theme/theme-provider";
import { isThemePreference, type ThemePreference } from "@/lib/theme";

/**
 * Syncs the signed-in user's stored preferences (user_preferences
 * table, Stage 02) into the client theme engine. Rendered inside the
 * guarded application shell, so every signed-in session adopts the
 * account's theme and reduced-motion choice — across devices — while
 * guests keep using their device-local choice.
 *
 * The account value wins over any local override: the settings form is
 * the deliberate place where the stored preference is changed.
 */
export function SyncAccountPreferences({
  theme,
  reducedMotion,
}: {
  theme: string | null;
  reducedMotion: boolean | null;
}) {
  const { setPreference, setReducedMotion } = useTheme();
  const syncedTheme = useRef<string | null>(null);
  const syncedMotion = useRef<boolean | null>(null);

  useEffect(() => {
    if (isThemePreference(theme) && syncedTheme.current !== theme) {
      syncedTheme.current = theme;
      setPreference(theme as ThemePreference);
    }
    if (typeof reducedMotion === "boolean" && syncedMotion.current !== reducedMotion) {
      syncedMotion.current = reducedMotion;
      setReducedMotion(reducedMotion);
    }
  }, [theme, reducedMotion, setPreference, setReducedMotion]);

  return null;
}
