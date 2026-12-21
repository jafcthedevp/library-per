/**
 * Reglas puras de los Quotes de lectores (spec 0006): color, nota y paginación. La base
 * repite las mismas reglas (`publish_quote`); aquí se validan antes para dar el mensaje
 * justo.
 */
import { isQuoteId, isTimestamp } from "@/lib/domain/identifiers";
import { takeLimited } from "@/lib/domain/limited-list";
import { characterCount } from "@/lib/domain/text";
import {
  QUOTE_COLORS,
  type QuoteColor,
  type QuoteCursor,
  type ReaderQuote,
  type ReaderQuotePage,
} from "@/lib/domain/types";

/** Máximo de caracteres de la nota (`check` de `quotes.note`). */
export const QUOTE_NOTE_MAX_LENGTH = 280;

/** Quotes por página en un perfil y en Siguiendo. */
export const QUOTE_PAGE_SIZE = 20;

export function isQuoteColor(value: unknown): value is QuoteColor {
  return QUOTE_COLORS.some((color) => color === value);
}

export type QuoteNoteResult =
  { ok: true; note: string | null } | { ok: false; reason: "too-long" };

/** Recorta la nota; vacía es "sin nota" (`null`), como la guarda la base. */
export function normalizeQuoteNote(raw: string): QuoteNoteResult {
  const note = raw.trim();
  if (note === "") return { ok: true, note: null };
  if (characterCount(note) > QUOTE_NOTE_MAX_LENGTH) {
    return { ok: false, reason: "too-long" };
  }
  return { ok: true, note };
}

/**
 * Lee un cursor que llega del navegador, o `null` si no lo es. El formato es estricto
 * porque la fecha acaba dentro del texto de un filtro de PostgREST.
 */
export function parseQuoteCursor(raw: unknown): QuoteCursor | null {
  if (typeof raw !== "object" || raw === null) return null;
  if (!("createdAt" in raw) || !("quoteId" in raw)) return null;
  const { createdAt, quoteId } = raw;
  if (typeof createdAt !== "string" || typeof quoteId !== "string") return null;
  return isTimestamp(createdAt) && isQuoteId(quoteId)
    ? { createdAt, quoteId }
    : null;
}

/**
 * Corta una lista pedida con `pageSize + 1` filas (de la más nueva a la más antigua): si
 * llegó una de más, la página sigue desde la última que se muestra.
 */
export function toReaderQuotePage(
  quotes: readonly ReaderQuote[],
  pageSize: number = QUOTE_PAGE_SIZE,
): ReaderQuotePage {
  const { items, hasMore } = takeLimited(quotes, pageSize);
  const last = items.at(-1);
  return {
    items,
    next:
      hasMore && last ? { createdAt: last.createdAt, quoteId: last.id } : null,
  };
}
