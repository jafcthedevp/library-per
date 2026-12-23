import { blockText } from "@/lib/domain/books";
import type {
  ChapterBlock,
  ChapterQuote,
  ChapterSummary,
} from "@/lib/domain/types";

/** Máximo de caracteres de una cita (igual que en la pantalla Citar). */
export const QUOTE_MAX_LENGTH = 280;

/** Marca el texto del capítulo, para medir cuánto se ha leído. */
export const CHAPTER_TEXT_ATTRIBUTE = "data-chapter-text";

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

/** Dónde está el texto del capítulo respecto a la ventana, en píxeles. */
export interface TextPosition {
  /** Borde superior del texto; negativo cuando ya pasó por arriba. */
  top: number;
  height: number;
  viewportHeight: number;
}

/** Cuánto del capítulo se ha leído: 0 al empezar y 100 cuando se ve su última línea. */
export function readPercent({
  top,
  height,
  viewportHeight,
}: TextPosition): number {
  if (top + height <= viewportHeight) return 100;
  const travel = height - viewportHeight;
  if (travel <= 0) return 0;
  return Math.round(Math.min(Math.max(-top / travel, 0), 1) * 100);
}

export interface BarState {
  hidden: boolean;
  scrollY: number;
}

/** Cerca del principio la barra no se esconde. */
const BAR_FREE_PX = 120;
/** Un temblor del dedo o de la rueda no cuenta como cambio de dirección. */
const BAR_STEP_PX = 8;

/** La barra del lector se esconde al bajar y vuelve al subir. */
export function nextBarState(state: BarState, scrollY: number): BarState {
  if (scrollY <= BAR_FREE_PX) return { hidden: false, scrollY };
  if (Math.abs(scrollY - state.scrollY) < BAR_STEP_PX) return state;
  return { hidden: scrollY > state.scrollY, scrollY };
}
