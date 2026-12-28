"use client";

import { useTheme } from "@/components/theme/theme-provider";
import { useHydrated } from "@/components/theme/use-hydrated";
import { saveThemeAction } from "@/server/auth/settings-actions";
import { themePreferences, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils/cn";
import { useToast } from "@/components/ui/toast";
import { Monitor, Moon, Sun } from "lucide-react";

/**
 * Compact theme control for headers: cycles light → dark → system and
 * announces what the NEXT click will do (the current state is visible
 * in the icon). Applies locally immediately; signed-in users get the
 * choice mirrored into their account preferences via saveThemeAction.
 */
export function ThemeToggle({ persistToAccount = true }: { persistToAccount?: boolean }) {
  const { preference, setPreference } = useTheme();
  const { notify } = useToast();
  const mounted = useHydrated();

  // Avoid an SSR/client icon mismatch during hydration.
  if (!mounted) {
    return <span className="inline-block h-10 w-10" aria-hidden="true" />;
  }

  const next: ThemePreference =
    themePreferences[(themePreferences.indexOf(preference) + 1) % themePreferences.length];
  const nextLabel = {
    light: "Switch to light theme",
    dark: "Switch to dark theme",
    system: "Follow system theme",
  }[next];

  const Icon = next === "light" ? Sun : next === "dark" ? Moon : Monitor;

  function changeTheme(value: ThemePreference) {
    setPreference(value);
    if (!persistToAccount) return;
    // The visual state is already applied; persist the account choice
    // in the background. Guest sessions have nothing to persist (the
    // action reports canPersist=false) — that is not an error.
    void saveThemeAction(value).then((result) => {
      if (!result.ok && result.canPersist) {
        notify({
          title: "Theme not saved to your account",
          message: result.message,
          variant: "error",
        });
      }
    });
  }

  return (
    <button
      type="button"
      onClick={() => changeTheme(next)}
      aria-label={nextLabel}
      title={nextLabel}
      className="inline-flex h-10 w-10 items-center justify-center rounded-button border border-border-strong bg-surface text-ink-secondary transition-colors duration-(--duration-fast) ease-out-soft hover:bg-surface-muted hover:text-ink"
    >
      <Icon size={18} strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
}

/**
 * Segmented control (Light / System / Dark) used inside the settings
 * form and the design-system reference. Real radio inputs: native
 * keyboard support (arrows, space), and because they carry the given
 * field name the choice is submitted with the surrounding form. The
 * visual theme applies instantly on change; persistence happens when
 * the surrounding form is saved.
 */
export function ThemeSwitcher({
  name = "theme",
  defaultValue = "system",
  className,
}: {
  /** Field name submitted with the surrounding form. */
  name?: string;
  defaultValue?: ThemePreference;
  className?: string;
}) {
  const { preference, setPreference } = useTheme();
  const mounted = useHydrated();

  const options: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
    { value: "light", label: "Light", icon: Sun },
    { value: "system", label: "System", icon: Monitor },
    { value: "dark", label: "Dark", icon: Moon },
  ];

  const active = mounted ? preference : defaultValue;

  return (
    <fieldset className={className}>
      <div
        role="radiogroup"
        aria-label="Theme"
        className="inline-flex rounded-button border border-border-strong bg-surface p-1"
      >
        {options.map(({ value, label, icon: Icon }) => {
          const checked = active === value;
          const id = `${name}-option-${value}`;
          return (
            <div key={value} className="relative">
              <input
                type="radio"
                id={id}
                name={name}
                value={value}
                checked={checked}
                onChange={() => setPreference(value)}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={cn(
                  "inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-md px-3 text-sm font-bold transition-colors duration-(--duration-fast) ease-out-soft",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                  checked
                    ? "bg-accent-soft text-accent-strong"
                    : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                )}
              >
                <Icon size={15} strokeWidth={2.25} aria-hidden="true" />
                {label}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
