import type { ForYouQuote } from "@/lib/data/feed-mappers";
import { formatOrdinal } from "@/lib/domain/books";
import type { BookCategory, FeedReason, HexColor } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import type { ReaderQuoteLink } from "@/features/quotes/reader-quote-model";

/** Aviso de un Quote cuyo párrafo ya no está en el capítulo publicado. */
export const FRAGMENT_MISSING_NOTICE =
  "No encontramos este fragmento: el párrafo original se editó o se eliminó.";

export const FEED_LOAD_FAILED =
  "No pudimos cargar más Quotes. Inténtalo de nuevo.";

/** Datos mínimos de un Quote para el feed (no se envía el libro completo al cliente). */
export interface FeedItem {
  quoteId: string;
  text: string;
  bookId: string;
  bookSlug: string;
  bookTitle: string;
  bookNumberLabel: string;
  category: BookCategory;
  chapterNumber: number;
  chapterTitle: string;
  coverColor: HexColor;
  /** El párrafo del Quote se editó o se eliminó: se avisa y se enlaza sin ancla. */
  fragmentMissing: boolean;
  /** Destacado por el autor en el Estudio: tiene ancla en el lector. */
  isFeatured: boolean;
  owner: { id: string; username: string | null };
  /** Comentario de quien lo publicó; `null` si no escribió ninguno. */
  note: string | null;
  /** Por qué Para ti lo muestra (spec 0007). */
  reason: FeedReason;
}

export function toFeedItem(quote: ForYouQuote): FeedItem {
  return {
    quoteId: quote.quote.id,
    text: quote.quote.text,
    bookId: quote.book.id,
    bookSlug: quote.book.slug,
    bookTitle: quote.book.title,
    bookNumberLabel: formatOrdinal(quote.book.number),
    category: quote.book.category,
    chapterNumber: quote.chapter.number,
    chapterTitle: quote.chapter.title,
    coverColor: quote.book.coverColor,
    fragmentMissing: quote.fragmentMissing,
    isFeatured: quote.isFeatured,
    owner: quote.owner,
    note: quote.note,
    reason: quote.reason,
  };
}

/**
 * "Leer este capítulo": un destacado va a su ancla del lector; uno de un lector, a la frase
 * (fragmento de texto, que solo funciona en una carga completa); si el fragmento ya no
 * está, al inicio del capítulo.
 */
export function quoteReadLink(item: FeedItem): ReaderQuoteLink {
  const { bookSlug, chapterNumber } = item;
  if (item.fragmentMissing) {
    return { kind: "page", href: routes.chapter(bookSlug, chapterNumber) };
  }
  if (item.isFeatured) {
    return {
      kind: "page",
      href: routes.chapterAtQuote(bookSlug, chapterNumber, item.quoteId),
    };
  }
  return {
    kind: "text-fragment",
    href: routes.chapterAtText(bookSlug, chapterNumber, item.text),
  };
}

/** El `@usuario` que se muestra bajo un Quote de lector; los destacados no lo llevan. */
export function shownOwner(item: FeedItem): string | null {
  return item.isFeatured ? null : item.owner.username;
}

export type FeedScope = "for-you" | "this-book";

/** Lo cargado de una pestaña y si la base tiene más. */
export interface FeedList {
  items: readonly FeedItem[];
  hasMore: boolean;
}

/** Una página más, sin repetir Quotes que ya estaban. */
export function appendPage(list: FeedList, page: FeedList): FeedList {
  const ids = new Set(list.items.map((item) => item.quoteId));
  return {
    items: [
      ...list.items,
      ...page.items.filter((item) => !ids.has(item.quoteId)),
    ],
    hasMore: page.hasMore,
  };
}

/** Una página más de Para ti o de Este libro y a cuáles dio Me gusta quien mira. */
export type FeedPageResult =
  | { ok: true; page: FeedList; likedQuoteIds: readonly string[] }
  | { ok: false; message: string };

/** Cuántos Quotes antes del final se pide la página siguiente. */
export const PREFETCH_DISTANCE = 3;

/** ¿Toca pedir la página siguiente al llegar al Quote `index`? */
export function shouldPrefetch(list: FeedList, index: number): boolean {
  return list.hasMore && index >= list.items.length - PREFETCH_DISTANCE;
}

/** Este libro empieza por el Quote que se estaba viendo; la base trae el resto. */
export function startThisBook(current: FeedItem): FeedList {
  return { items: [current], hasMore: true };
}

/** El contador bajo el Quote: el total solo se conoce cuando ya no hay más. */
export function positionLabel(list: FeedList, index: number): string {
  const position = `Fragmento ${index + 1}`;
  return list.hasMore ? position : `${position} de ${list.items.length}`;
}

/** Los Quotes con Me gusta tras marcar (`liked = true`) o quitar el de `quoteId`. */
export function withQuoteLike(
  likedIds: ReadonlySet<string>,
  quoteId: string,
  liked: boolean,
): ReadonlySet<string> {
  const next = new Set(likedIds);
  if (liked) next.add(quoteId);
  else next.delete(quoteId);
  return next;
}
