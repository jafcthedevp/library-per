import {
  formatOrdinal,
  pluralize,
  publishedChapters,
} from "@/lib/domain/books";
import {
  CLASSIC_CATEGORIES,
  OWN_CATEGORIES,
  type Book,
  type BookCategory,
  type HexColor,
  type ShelfId,
} from "@/lib/domain/types";

export const ALL_FILTER = "Todos";
export type GalleryFilter = typeof ALL_FILTER | BookCategory;

/** Lo que la galería necesita de cada libro, ya formateado. */
export interface GalleryCard {
  slug: string;
  category: BookCategory;
  numberLabel: string;
  coverColor: HexColor;
  /** Texto vertical de la tarjeta plegada. */
  sideLabel: string;
  badge: string;
  eyebrow: string;
  title: string;
  line: string;
}

export const SHELVES: readonly { id: ShelfId; label: string }[] = [
  { id: "mine", label: "Mis libros" },
  { id: "classics", label: "Clásicos peruanos" },
];

export function filtersFor(shelf: ShelfId): readonly GalleryFilter[] {
  const categories = shelf === "mine" ? OWN_CATEGORIES : CLASSIC_CATEGORIES;
  return [ALL_FILTER, ...categories];
}

export function toGalleryCard(book: Book): GalleryCard {
  const numberLabel = formatOrdinal(book.number);
  if (book.shelf === "mine") {
    const chapterCount = publishedChapters(book).length;
    return {
      slug: book.slug,
      category: book.category,
      numberLabel,
      coverColor: book.coverColor,
      sideLabel: book.category,
      badge: "Portada animada en loop",
      eyebrow: `Libro ${numberLabel} · ${book.category} · ${pluralize(chapterCount, "capítulo", "capítulos")}`,
      title: book.title,
      line: book.hook,
    };
  }
  const { author } = book;
  return {
    slug: book.slug,
    category: book.category,
    numberLabel,
    coverColor: book.coverColor,
    sideLabel: author.name,
    badge: "Clásico · Dominio público",
    eyebrow: `Clásico · ${book.category}`,
    title: book.title,
    line: `${author.name} (${author.bornYear}–${author.diedYear})`,
  };
}

export function filterCards(
  cards: readonly GalleryCard[],
  filter: GalleryFilter,
): GalleryCard[] {
  if (filter === ALL_FILTER) return [...cards];
  return cards.filter((card) => card.category === filter);
}

/** Mantiene el índice activo dentro de la lista (o -1 si está vacía). */
export function clampActiveIndex(index: number, length: number): number {
  if (length === 0) return -1;
  return Math.min(Math.max(index, 0), length - 1);
}

/** Mensaje cuando no hay tarjetas: distingue el estante vacío de un filtro sin libros. */
export function emptyGalleryMessage(booksOnShelf: number): string {
  return booksOnShelf === 0
    ? "Aún no hay libros en este estante."
    : "No hay libros en esta categoría todavía.";
}
