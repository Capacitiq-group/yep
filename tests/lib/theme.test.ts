import { describe, expect, it } from "vitest";

import {
  MOTION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  isThemePreference,
  resolveTheme,
  themeBootstrapScript,
  themePreferences,
} from "@/lib/theme";

describe("theme preference validation", () => {
  it("accepts exactly the three known preferences", () => {
    expect(themePreferences).toEqual(["system", "light", "dark"]);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isThemePreference("blue")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
    expect(isThemePreference(undefined)).toBe(false);
    expect(isThemePreference(42)).toBe(false);
    expect(isThemePreference("")).toBe(false);
  });
});

describe("resolveTheme", () => {
  it("explicit light wins regardless of the system setting", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("explicit dark wins regardless of the system setting", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
  });

  it("system follows the OS setting", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("themeBootstrapScript", () => {
  it("references both storage keys", () => {
    expect(themeBootstrapScript).toContain(THEME_STORAGE_KEY);
    expect(themeBootstrapScript).toContain(MOTION_STORAGE_KEY);
  });

  it("resolves the system preference before first paint", () => {
    expect(themeBootstrapScript).toContain("prefers-color-scheme: dark");
    expect(themeBootstrapScript).toContain("document.documentElement.dataset.theme");
  });

  it("applies the reduced-motion attribute when stored", () => {
    expect(themeBootstrapScript).toContain("dataset.motion");
  });

  it("is self-contained and fails soft", () => {
    // Wrapped in try/catch so private browsing cannot break the page.
    expect(themeBootstrapScript).toContain("try{");
    expect(themeBootstrapScript).toContain("catch(e)");
    expect(themeBootstrapScript).not.toContain("\n");
  });
});
