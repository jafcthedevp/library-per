"use client";

/** La preferencia de tema en el navegador, compartida por el selector y el lector. */
import { useSyncExternalStore } from "react";

import {
  DEFAULT_THEME_PREFERENCE,
  LIGHT_SCHEME_QUERY,
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type Theme,
  type ThemePreference,
} from "@/lib/theme/theme-model";

const listeners = new Set<() => void>();
/** Solo se usa si el navegador bloquea `localStorage`: dura lo que la página. */
let unsavedPreference: string | null = null;

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(
      localStorage.getItem(THEME_STORAGE_KEY) ?? unsavedPreference,
    );
  } catch {
    // Almacenamiento bloqueado por el navegador: vale lo elegido en esta página.
    return parseThemePreference(unsavedPreference);
  }
}

function readTheme(): Theme {
  return resolveTheme(readPreference(), matchMedia(LIGHT_SCHEME_QUERY).matches);
}

/** Avisa si cambia la elección (aquí o en otra pestaña) o el tema del dispositivo. */
function subscribe(listener: () => void): () => void {
  const device = matchMedia(LIGHT_SCHEME_QUERY);
  listeners.add(listener);
  window.addEventListener("storage", listener);
  device.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
    device.removeEventListener("change", listener);
  };
}

export function saveThemePreference(preference: ThemePreference): void {
  unsavedPreference = preference;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Almacenamiento bloqueado o lleno: el tema cambia igual, pero no se recuerda.
  }
  for (const listener of listeners) listener();
}

/** Mantiene el `data-theme` de `<html>` al día; el primero lo puso `THEME_SCRIPT`. */
export function keepDocumentTheme(): () => void {
  return subscribe(() => {
    document.documentElement.dataset.theme = readTheme();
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
  return useSyncExternalStore(subscribe, readTheme, () => "dark");
}
