"use client";

/** La preferencia de tema en el navegador, compartida por el selector y el lector. */
import { useSyncExternalStore } from "react";

import { storedPreference } from "@/lib/stored-preference";
import {
  DEFAULT_THEME_PREFERENCE,
  LIGHT_SCHEME_QUERY,
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type Theme,
  type ThemePreference,
} from "@/lib/theme/theme-model";

const stored = storedPreference(THEME_STORAGE_KEY);

function readPreference(): ThemePreference {
  return parseThemePreference(stored.read());
}

export function readSiteTheme(): Theme {
  return resolveTheme(readPreference(), matchMedia(LIGHT_SCHEME_QUERY).matches);
}

/** Avisa si cambia la elección (aquí o en otra pestaña) o el tema del dispositivo. */
function subscribe(listener: () => void): () => void {
  const device = matchMedia(LIGHT_SCHEME_QUERY);
  const stop = stored.subscribe(listener);
  device.addEventListener("change", listener);
  return () => {
    stop();
    device.removeEventListener("change", listener);
  };
}

export function saveThemePreference(preference: ThemePreference): void {
  stored.save(preference);
}

/** Mantiene el `data-theme` de `<html>` al día; el primero lo puso `THEME_SCRIPT`. */
export function keepDocumentTheme(): () => void {
  return subscribe(() => {
    document.documentElement.dataset.theme = readSiteTheme();
  });
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    subscribe,
    readPreference,
    () => DEFAULT_THEME_PREFERENCE,
  );
}

/** El tema que se ve en el sitio, ya resuelto. */
export function useSiteTheme(): Theme {
  return useSyncExternalStore(subscribe, readSiteTheme, () => "dark");
}
