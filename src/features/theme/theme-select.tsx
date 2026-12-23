"use client";

import { DeviceIcon, MoonIcon, SunIcon } from "@/components/ui/icons";
import type { Dictionary } from "@/lib/i18n/dictionary";
import {
  parseThemePreference,
  THEME_PREFERENCES,
  type ThemePreference,
} from "@/lib/theme/theme-model";
import {
  saveThemePreference,
  useThemePreference,
} from "@/lib/theme/theme-store";

const icons: Record<ThemePreference, typeof MoonIcon> = {
  dark: MoonIcon,
  light: SunIcon,
  system: DeviceIcon,
};

/** Selector de tema: se ve un icono, pero es un `<select>` normal que lo cubre entero. */
export function ThemeSelect({ texts }: { texts: Dictionary["theme"] }) {
  const preference = useThemePreference();
  const Icon = icons[preference];
  return (
    <span className="relative flex size-11 items-center justify-center rounded-full text-fg-soft outline-offset-2 outline-fg hover:text-fg has-focus-visible:outline-2">
      <Icon />
      <select
        aria-label={texts.label}
        title={`${texts.label}: ${texts[preference]}`}
        value={preference}
        onChange={(event) =>
          saveThemePreference(parseThemePreference(event.target.value))
        }
        className="absolute inset-0 cursor-pointer bg-surface text-fg opacity-0"
      >
        {THEME_PREFERENCES.map((option) => (
          <option key={option} value={option}>
            {texts[option]}
          </option>
        ))}
      </select>
    </span>
  );
}
