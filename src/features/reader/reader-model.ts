import { blockText } from "@/lib/domain/books";
import type {
  ChapterBlock,
  ChapterQuote,
  ChapterSummary,
} from "@/lib/domain/types";

export type ReaderTheme = "light" | "dark";

export const FONT_SIZES = [
  { id: "normal", label: "normal", size: "20px" },
  { id: "grande", label: "grande", size: "22px" },
  { id: "muy-grande", label: "muy grande", size: "24px" },
] as const;
export type FontSizeId = (typeof FONT_SIZES)[number]["id"];

/** Máximo de caracteres de una cita (igual que en la pantalla Citar). */
export const QUOTE_MAX_LENGTH = 280;

/** Convierte el segmento `[capitulo]` de la URL en número; `null` si no es válido. */
export function parseChapterParam(raw: string): number | null {
  if (!/^[1-9]\d{0,3}$/u.test(raw)) return null;
  return Number(raw);
}

export type ChapterMark = "read" | "current" | "pending";

export interface ChapterNavItem {
  number: number;
  title: string;
  mark: ChapterMark;
}

export function chapterNavItems(
  chapters: readonly ChapterSummary[],
  currentNumber: number,
): ChapterNavItem[] {
  return chapters.map((chapter) => ({
    number: chapter.number,
    title: chapter.title,
    mark:
      chapter.number < currentNumber
        ? "read"
        : chapter.number === currentNumber
          ? "current"
          : "pending",
  }));
}

export function adjacentChapters(
  chapters: readonly ChapterSummary[],
  currentNumber: number,
): { previous: ChapterSummary | null; next: ChapterSummary | null } {
  const index = chapters.findIndex(
    (chapter) => chapter.number === currentNumber,
  );
  if (index === -1) return { previous: null, next: null };
  return {
    previous: chapters[index - 1] ?? null,
    next: chapters[index + 1] ?? null,
  };
}

/** Espacios y saltos seguidos cuentan como uno (`private.collapse_spaces` en la base). */
function collapseSpaces(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

/** Normaliza el texto seleccionado; `null` si no sirve para citar. */
export function normalizeSelection(raw: string): string | null {
  const text = collapseSpaces(raw);
  if (text.length === 0) return null;
  return text.length > QUOTE_MAX_LENGTH
    ? `${text.slice(0, QUOTE_MAX_LENGTH - 1).trimEnd()}…`
    : text;
}

/** Si `normalizeSelection` tuvo que cortar el texto (deja "…" al final del máximo). */
export function isCutSelection(text: string): boolean {
  // Un espacio justo antes del corte se quita: queda un carácter menos.
  return text.endsWith("…") && text.length >= QUOTE_MAX_LENGTH - 1;
}

export function nextFontSize(current: FontSizeId): FontSizeId {
  const index = FONT_SIZES.findIndex((size) => size.id === current);
  const next = FONT_SIZES[(index + 1) % FONT_SIZES.length];
  return next ? next.id : current;
}

/**
 * El índice del primer bloque que contiene el fragmento, o -1 (párrafos, estrofas y
 * bloques `quote`; los títulos no cuentan). Es la regla de la base
 * (`private.fragment_in_blocks`): en un libro propio (`formatted`) se compara sin
 * asteriscos, y los saltos entre versos valen como espacios.
 */
export function fragmentFinder(
  blocks: readonly ChapterBlock[],
  formatted: boolean,
): (fragment: string) => number {
  const texts = blocks.map((block) => {
    if (block.kind === "heading" || block.kind === "scene-break") return null;
    const text = blockText(block);
    return collapseSpaces(formatted ? text.replaceAll("*", "") : text);
  });
  return (fragment) => {
    const wanted = collapseSpaces(fragment);
    return texts.findIndex((text) => text !== null && text.includes(wanted));
  };
}

/**
 * En qué bloque del capítulo está cada Quote. Devuelve, por índice de bloque, los ids de
 * sus Quotes en el orden recibido. Un Quote que no se encuentra no se ancla.
 */
export function quoteAnchors(
  blocks: readonly ChapterBlock[],
  quotes: readonly ChapterQuote[],
  formatted: boolean,
): ReadonlyMap<number, readonly string[]> {
  const findFragment = fragmentFinder(blocks, formatted);
  const anchors = new Map<number, string[]>();
  for (const quote of quotes) {
    const index = findFragment(quote.text);
    if (index === -1) continue;
    anchors.set(index, [...(anchors.get(index) ?? []), quote.id]);
  }
  return anchors;
}
