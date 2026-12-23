import { afterEach, describe, expect, it, vi } from "vitest";

import {
  parseThemePreference,
  resolveTheme,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
} from "@/lib/theme/theme-model";

function setDevice(light: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: light }));
}

function runScript() {
  // jsdom no ejecuta los `<script>` de la página: se evalúa el mismo texto.
  new Function(THEME_SCRIPT)();
  return document.documentElement.dataset.theme;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("parseThemePreference", () => {
  it("acepta las tres opciones", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("system")).toBe("system");
  });

  it("sin valor o con uno inválido es oscuro", () => {
    expect(parseThemePreference(null)).toBe("dark");
    expect(parseThemePreference("")).toBe("dark");
    expect(parseThemePreference("LIGHT")).toBe("dark");
  });
});

describe("resolveTheme", () => {
  it("Oscuro y Claro no dependen del dispositivo; Sistema sí", () => {
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });
});

describe("THEME_SCRIPT", () => {
  it.each([null, "dark", "light", "system", "otro"])(
    "con %s guardado da lo mismo que resolveTheme",
    (saved) => {
      if (saved !== null) localStorage.setItem(THEME_STORAGE_KEY, saved);
      for (const light of [true, false]) {
        setDevice(light);
        expect(runScript()).toBe(
          resolveTheme(parseThemePreference(saved), light),
        );
      }
    },
  );

  it("si el navegador bloquea localStorage queda oscuro", () => {
    setDevice(true);
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new DOMException("bloqueado", "SecurityError");
      },
      clear: () => undefined,
    });
    expect(runScript()).toBe("dark");
  });
});
