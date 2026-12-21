/**
 * Convierte las filas de `quotes` con su dueño en tipos del dominio (spec 0006).
 * Funciones puras; una fila inválida lanza `CatalogRowError` con su ruta, nunca se
 * descarta en silencio.
 */
import { CatalogRowError, positiveInteger } from "@/lib/data/catalog-mappers";
import {
  isoDate,
  READER_COLUMNS,
  toEmbeddedCount,
  toReader,
  type EmbeddedCount,
  type ReaderRow,
} from "@/lib/data/community-mappers";
import type { Tables } from "@/lib/data/database.types";
import { isQuoteColor } from "@/lib/domain/quotes";
import type { QuoteColor, ReaderQuote } from "@/lib/domain/types";

/**
 * Un Quote con su dueño, dónde está y sus Me gusta, en una petición. `quotes` llega a
 * `profiles` por dos caminos (el dueño y quienes le dieron Me gusta): la clave foránea
 * dice cuál.
 */
export const READER_QUOTE_COLUMNS =
  `id, text, color, note, created_at, missing_since, hidden_at, feed_position, owner:profiles!quotes_owner_id_fkey(${READER_COLUMNS}), chapter:chapters!inner(number, book:books!inner(slug, title)), likes:quote_likes(count)` as const;

export interface ReaderQuoteRow extends Pick<
  Tables<"quotes">,
  | "id"
  | "text"
  | "color"
  | "note"
  | "created_at"
  | "missing_since"
  | "hidden_at"
  | "feed_position"
> {
  owner: ReaderRow | null;
  chapter: { number: number; book: { slug: string; title: string } };
  likes: EmbeddedCount;
}

function quoteColor(value: string, path: string): QuoteColor {
  if (!isQuoteColor(value)) {
    throw new CatalogRowError(path, `color de Quote desconocido: ${value}`);
  }
  return value;
}

export function toReaderQuote(
  row: ReaderQuoteRow,
  path = "quote",
): ReaderQuote {
  return {
    id: row.id,
    bookSlug: row.chapter.book.slug,
    bookTitle: row.chapter.book.title,
    chapterNumber: positiveInteger(
      row.chapter.number,
      `${path}.chapter.number`,
    ),
    text: row.text,
    owner: toReader(row.owner, `${path}.owner`),
    color: quoteColor(row.color, `${path}.color`),
    note: row.note,
    createdAt: isoDate(row.created_at, `${path}.created_at`),
    likeCount: toEmbeddedCount(row.likes, `${path}.likes`),
    fragmentMissing: row.missing_since !== null,
    isHidden: row.hidden_at !== null,
    isFeatured: row.feed_position !== null,
  };
}
