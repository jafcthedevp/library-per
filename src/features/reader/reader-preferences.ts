/** Tema propio y tamaño de letra del lector (spec 0010): lo que se guarda y cómo se lee. */
import type { Theme } from "@/lib/theme/theme-model";

/** Los tamaños en píxeles están en globals.css (`data-reader-size`). */
export const FONT_SIZES = ["normal", "grande", "muy-grande"] as const;
export type FontSizeId = (typeof FONT_SIZES)[number];

export const READER_THEME_KEY = "lector-tema";
export const READER_SIZE_KEY = "lector-letra";

/** `null`: sin elección propia, el lector sigue el tema del sitio. */
export function parseReaderTheme(value: string | null): Theme | null {
  return value === "dark" || value === "light" ? value : null;
}

export function parseFontSize(value: string | null): FontSizeId {
  return FONT_SIZES.find((size) => size === value) ?? "normal";
}

export function nextFontSize(current: FontSizeId): FontSizeId {
  const next = FONT_SIZES[FONT_SIZES.indexOf(current) + 1];
  return next ?? "normal";
}

/**
 * Lo que se guarda al alternar el tema del lector: volver al del sitio es dejar de tener
 * uno propio, para que lo siga si cambia después.
 */
export function toggledReaderTheme(shown: Theme, site: Theme): Theme | null {
  const next = shown === "dark" ? "light" : "dark";
  return next === site ? null : next;
}

/**
 * Pone en `<html>` lo guardado antes del primer pintado, como `THEME_SCRIPT`. Repite las
 * reglas de `parse…`; su prueba las compara.
 */
export const READER_SCRIPT = `(()=>{try{const d=document.documentElement.dataset,t=localStorage.getItem("${READER_THEME_KEY}"),s=localStorage.getItem("${READER_SIZE_KEY}");if(t==="dark"||t==="light")d.readerTheme=t;if(${JSON.stringify(FONT_SIZES)}.includes(s))d.readerSize=s}catch{}})()`;
