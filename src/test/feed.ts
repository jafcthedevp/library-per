/** Constructores de Quotes del feed para las pruebas (spec 0007). */
import type { FeedItem } from "@/features/quotes/quote-feed-model";

export const BOOK_A_ID = "0b6f6f0e-0000-4000-8000-00000000000a";
export const BOOK_B_ID = "0b6f6f0e-0000-4000-8000-00000000000b";

/** Un Quote destacado del autor en el libro `bookSlug`, con el motivo "Destacado". */
export function feedItem(
  n: number,
  bookSlug = "a",
  overrides: Partial<FeedItem> = {},
): FeedItem {
  return {
    quoteId: `q-${n}`,
    text: `Fragmento ${n}`,
    bookId: bookSlug === "a" ? BOOK_A_ID : BOOK_B_ID,
    bookSlug,
    bookTitle: `Libro ${bookSlug}`,
    bookNumberLabel: "01",
    category: "Romance",
    chapterNumber: n,
    chapterTitle: `Capítulo ${n}`,
    coverColor: "#8C2F39",
    fragmentMissing: false,
    isFeatured: true,
    owner: { id: "autor", username: "autor" },
    note: null,
    reason: { kind: "featured" },
    ...overrides,
  };
}

/** Un Quote de una lectora, con su nota. */
export function readerFeedItem(n: number, bookSlug = "a"): FeedItem {
  return feedItem(n, bookSlug, {
    isFeatured: false,
    owner: { id: "ana", username: "ana" },
    note: "Me encantó",
    reason: { kind: "following", username: "ana" },
  });
}
