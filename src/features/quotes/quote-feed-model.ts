import type { QuoteContext } from "@/lib/data/catalog";
import { formatOrdinal } from "@/lib/domain/books";
import type { BookCategory, HexColor } from "@/lib/domain/types";
import { routes } from "@/lib/routes";

/** Aviso de un Quote cuyo párrafo ya no está en el capítulo publicado. */
export const FRAGMENT_MISSING_NOTICE =
  "No encontramos este fragmento: el párrafo original se editó o se eliminó.";

/** Datos mínimos de un Quote para el feed (no se envía el libro completo al cliente). */
export interface FeedItem {
  quoteId: string;
  text: string;
  bookSlug: string;
  bookTitle: string;
  bookNumberLabel: string;
  category: BookCategory;
  chapterNumber: number;
  chapterTitle: string;
  coverColor: HexColor;
  /** El párrafo del Quote se editó o se eliminó: se avisa y se enlaza sin ancla. */
  fragmentMissing: boolean;
}

export function toFeedItem({
  quote,
  book,
  chapter,
  fragmentMissing,
}: QuoteContext): FeedItem {
  return {
    quoteId: quote.id,
    text: quote.text,
    bookSlug: book.slug,
    bookTitle: book.title,
    bookNumberLabel: formatOrdinal(book.number),
    category: book.category,
    chapterNumber: chapter.number,
    chapterTitle: chapter.title,
    coverColor: book.coverColor,
    fragmentMissing,
  };
}

/**
 * "Leer este capítulo": va al párrafo del Quote, o al inicio del capítulo si el
 * fragmento ya no está.
 */
export function quoteReadHref(item: FeedItem): string {
  return item.fragmentMissing
    ? routes.chapter(item.bookSlug, item.chapterNumber)
    : routes.chapterAtQuote(item.bookSlug, item.chapterNumber, item.quoteId);
}

export type FeedScope = "for-you" | "this-book";

/** Quotes visibles según la pestaña. "Este libro" se ancla al libro del Quote actual. */
export function visibleItems(
  feed: readonly FeedItem[],
  scope: FeedScope,
  anchorBookSlug: string | null,
): FeedItem[] {
  if (scope === "for-you" || anchorBookSlug === null) return [...feed];
  return feed.filter((item) => item.bookSlug === anchorBookSlug);
}

export function nextIndex(current: number, length: number): number {
  if (length === 0) return 0;
  return (current + 1) % length;
}

/** Los Quotes con Me gusta tras marcar (`liked = true`) o quitar el de `quoteId`. */
export function withQuoteLike(
  likedIds: readonly string[],
  quoteId: string,
  liked: boolean,
): readonly string[] {
  const without = likedIds.filter((id) => id !== quoteId);
  return liked ? [...without, quoteId] : without;
}
