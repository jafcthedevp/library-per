import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  FONT_SIZES,
  nextFontSize,
  parseFontSize,
  parseReaderTheme,
  READER_SCRIPT,
  READER_SIZE_KEY,
  READER_THEME_KEY,
  toggledReaderTheme,
} from "@/features/reader/reader-preferences";

describe("preferencias del lector", () => {
  it("lo vacío o inválido es la opción por defecto", () => {
    expect(parseReaderTheme(null)).toBeNull();
    expect(parseReaderTheme("system")).toBeNull();
    expect(parseReaderTheme("light")).toBe("light");
    expect(parseFontSize(null)).toBe("normal");
    expect(parseFontSize("99px")).toBe("normal");
    expect(parseFontSize("grande")).toBe("grande");
  });

  it("el tamaño da la vuelta", () => {
    expect(FONT_SIZES.map(nextFontSize)).toEqual([
      "grande",
      "muy-grande",
      "normal",
    ]);
  });

  it("volver al tema del sitio borra la elección propia", () => {
    expect(toggledReaderTheme("dark", "dark")).toBe("light");
    expect(toggledReaderTheme("light", "dark")).toBeNull();
    expect(toggledReaderTheme("light", "light")).toBe("dark");
  });
});

describe("READER_SCRIPT", () => {
  const root = document.documentElement;

  function runScript(theme: string | null, size: string | null) {
    if (theme !== null) localStorage.setItem(READER_THEME_KEY, theme);
    if (size !== null) localStorage.setItem(READER_SIZE_KEY, size);
    const script = document.createElement("script");
    script.textContent = READER_SCRIPT;
    document.head.append(script);
    script.remove();
  }

  function clean() {
    localStorage.clear();
    delete root.dataset.readerTheme;
    delete root.dataset.readerSize;
  }
  beforeEach(clean);
  afterEach(clean);

  it.each([null, "dark", "light", "system"])("tema guardado: %s", (value) => {
    runScript(value, null);
    expect(root.dataset.readerTheme ?? null).toBe(parseReaderTheme(value));
  });

  it.each([null, ...FONT_SIZES, "otro"])("letra guardada: %s", (value) => {
    runScript(null, value);
    expect(root.dataset.readerSize ?? "normal").toBe(parseFontSize(value));
  });
});
