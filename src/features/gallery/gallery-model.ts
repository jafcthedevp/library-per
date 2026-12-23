import { bookReadingMinutes } from "@/lib/domain/books";
import {
  CLASSIC_CATEGORIES,
  OWN_CATEGORIES,
  type Book,
  type BookCategory,
  type ShelfId,
} from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import type { BookArtSource } from "@/features/book-art/book-art-model";

/** Sin filtro o una categoría del estante. */
export type GalleryFilter = "all" | BookCategory;

/** Lo que la galería necesita de cada libro, ya formateado. */
export interface GalleryCard {
  slug: string;
  title: string;
  /** Una línea: autor, categoría y minutos. */
  meta: string;
  art: BookArtSource;
}

export const SHELVES = [
  "mine",
  "classics",
] as const satisfies readonly ShelfId[];

/** Con uno o dos libros la tarjeta abierta no se estira a todo el ancho. */
export const FEW_CARDS = 2;

export function filtersFor(shelf: ShelfId): readonly GalleryFilter[] {
  return ["all", ...(shelf === "mine" ? OWN_CATEGORIES : CLASSIC_CATEGORIES)];
}

export function toGalleryCard(
  book: Book,
  texts: Pick<Dictionary, "categories" | "gallery">,
): GalleryCard {
  const minutes = bookReadingMinutes(book);
  return {
    slug: book.slug,
    title: book.title,
    meta: [
      ...(book.shelf === "classics" ? [book.author.name] : []),
      texts.categories[book.category],
      ...(minutes > 0
        ? [fillText(texts.gallery.minutes, { count: minutes })]
        : []),
    ].join(" · "),
    art: {
      category: book.category,
      coverColor: book.coverColor,
      number: book.number,
    },
  };
}

export function filterCards(
  cards: readonly GalleryCard[],
  filter: GalleryFilter,
): GalleryCard[] {
  if (filter === "all") return [...cards];
  return cards.filter((card) => card.art.category === filter);
}

/** Mantiene el índice activo dentro de la lista (o -1 si está vacía). */
export function clampActiveIndex(index: number, length: number): number {
  if (length === 0) return -1;
  return Math.min(Math.max(index, 0), length - 1);
}

/** En el carrusel, la tarjeta cuyo centro queda más cerca del centro de la fila (-1 sin tarjetas). */
export function nearestIndex(
  centers: readonly number[],
  viewportCenter: number,
): number {
  let nearest = -1;
  let best = Number.POSITIVE_INFINITY;
  centers.forEach((center, index) => {
    const distance = Math.abs(center - viewportCenter);
    if (distance < best) {
      best = distance;
      nearest = index;
    }
  });
  return nearest;
}
