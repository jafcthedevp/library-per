/** Texto que se cita, si se puede publicar y estados del formulario (specs 0001 y 0006). */
import { QUOTE_NOTE_MAX_LENGTH } from "@/lib/domain/quotes";
import { characterCount } from "@/lib/domain/text";
import type { ChapterBlock, HexColor, QuoteColor } from "@/lib/domain/types";
import {
  fragmentFinder,
  isCutSelection,
  normalizeSelection,
} from "@/features/reader/reader-model";

export const QUOTE_CARD_COLORS = [
  { id: "vino", color: "#5A1F27" },
  { id: "verde-azulado", color: "#1F3F43" },
  { id: "indigo", color: "#272A5E" },
] as const satisfies readonly {
  id: QuoteColor;
  color: HexColor;
}[];

/** El color de la tarjeta de un Quote. */
export function quoteCardColor(id: QuoteColor): HexColor {
  const option = QUOTE_CARD_COLORS.find((candidate) => candidate.id === id);
  return (option ?? QUOTE_CARD_COLORS[0]).color;
}

/**
 * Lee el texto a citar desde el parámetro de búsqueda. Si llega varias veces se
 * usa el primero; si está vacío o es solo espacio devuelve `null`.
 */
export function citeTextFromParam(
  value: string | readonly string[] | null | undefined,
): string | null {
  const raw = typeof value === "string" ? value : value?.[0];
  return raw === undefined ? null : normalizeSelection(raw);
}

/** Qué se quiere citar y, si no se puede publicar, por qué. */
export type CiteSelection =
  | { kind: "empty" }
  | { kind: "ready"; text: string }
  | { kind: "too-long"; text: string }
  /** No está tal cual en un párrafo del capítulo publicado: la base lo rechazaría. */
  | { kind: "not-found"; text: string };

export function citeSelection(
  text: string | null,
  blocks: readonly ChapterBlock[],
  formatted: boolean,
): CiteSelection {
  if (text === null) return { kind: "empty" };
  if (fragmentFinder(blocks, formatted)(text) !== -1) {
    return { kind: "ready", text };
  }
  return { kind: isCutSelection(text) ? "too-long" : "not-found", text };
}

export type QuoteLength = "short" | "medium" | "long";

/** La letra de una tarjeta depende de lo larga que sea la frase. */
export function quoteLength(text: string): QuoteLength {
  const length = characterCount(text);
  if (length < 60) return "short";
  return length < 130 ? "medium" : "long";
}

export const CITE_MESSAGES = {
  duplicate: "Ya publicaste este Quote.",
  fragmentNotFound:
    "Ese fragmento ya no está en el capítulo. Vuelve al capítulo y selecciónalo de nuevo.",
  invalidQuote:
    "No pudimos leer tu cita. Vuelve al capítulo y elígela de nuevo.",
  noteTooLong: `Tu comentario puede tener hasta ${QUOTE_NOTE_MAX_LENGTH} caracteres.`,
  noteTooManyLinks: "Máximo 2 enlaces en tu comentario.",
} as const;

/** Contador del comentario, siempre visible: "12/280". */
export function noteCounterLabel(note: string): string {
  return `${characterCount(note.trim())}/${QUOTE_NOTE_MAX_LENGTH}`;
}

/** Campos del formulario de Citar. */
export const CITE_FIELDS = {
  bookSlug: "bookSlug",
  chapterNumber: "chapterNumber",
  text: "text",
  color: "color",
  note: "note",
} as const;

export type PublishQuoteState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "published" };

export const IDLE_PUBLISH: PublishQuoteState = { status: "idle" };
