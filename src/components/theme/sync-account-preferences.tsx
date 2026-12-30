"use client";

import { useEffect, useRef } from "react";

import { useTheme } from "@/components/theme/theme-provider";
import { isThemePreference } from "@/lib/theme";
import { isDensity } from "@/features/settings/experience";

/**
 * Syncs the signed-in user's stored preferences (user_preferences
 * table, Stage 02) into the client theme engine. Rendered inside the
 * guarded application shell, so every signed-in session adopts the
 * account's theme, reduced-motion and density choice — across devices
 * — while guests keep using their device-local choice.
 *
 * The account value wins over any local override: the settings form is
 * the deliberate place where the stored preference is changed.
 */
export function SyncAccountPreferences({
  theme,
  reducedMotion,
  density,
}: {
  theme: string | null;
  reducedMotion: boolean | null;
  density: string | null;
}) {
  const { setPreference, setReducedMotion, setDensity } = useTheme();
  const syncedTheme = useRef<string | null>(null);
  const syncedMotion = useRef<boolean | null>(null);
  const syncedDensity = useRef<string | null>(null);

  useEffect(() => {
    if (isThemePreference(theme) && syncedTheme.current !== theme) {
      syncedTheme.current = theme;
      setPreference(theme);
    }
    if (typeof reducedMotion === "boolean" && syncedMotion.current !== reducedMotion) {
      syncedMotion.current = reducedMotion;
      setReducedMotion(reducedMotion);
    }
    if (isDensity(density) && syncedDensity.current !== density) {
      syncedDensity.current = density;
      setDensity(density);
    }
  }, [theme, reducedMotion, density, setPreference, setReducedMotion, setDensity]);

  return null;
}
