/** Tema del sitio (spec 0010): la preferencia guardada y el tema que resulta. */
export const THEME_PREFERENCES = ["dark", "light", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "dark" | "light";

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "dark";
export const THEME_STORAGE_KEY = "tema";
export const LIGHT_SCHEME_QUERY = "(prefers-color-scheme: light)";

/** Valida lo guardado en el navegador; cualquier otra cosa es el tema por defecto. */
export function parseThemePreference(value: string | null): ThemePreference {
  return (
    THEME_PREFERENCES.find((preference) => preference === value) ??
    DEFAULT_THEME_PREFERENCE
  );
}

export function resolveTheme(
  preference: ThemePreference,
  deviceIsLight: boolean,
): Theme {
  if (preference === "system") return deviceIsLight ? "light" : "dark";
  return preference;
}

/**
 * Pone el tema en `<html>` antes del primer pintado, para que no haya destello. Va como
 * texto en la página: repite `resolveTheme`, y su prueba compara los dos. Si el navegador
 * no deja leer `localStorage`, queda el tema por defecto.
 */
export const THEME_SCRIPT = `(()=>{let p=null;try{p=localStorage.getItem("${THEME_STORAGE_KEY}")}catch{}const light=p==="light"||(p==="system"&&matchMedia("${LIGHT_SCHEME_QUERY}").matches);document.documentElement.dataset.theme=light?"light":"dark"})()`;
