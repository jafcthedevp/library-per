import { formatOrdinal, publishedChapters } from "@/lib/domain/books";
import type {
  Book,
  ChapterStatus,
  ChapterSummary,
  OwnBook,
} from "@/lib/domain/types";

/** Capítulo con el que abre el Estudio: el primer borrador, o el último si no hay. */
export function defaultStudioChapter(book: Book): ChapterSummary | null {
  const sorted = book.chapters.toSorted((a, b) => a.number - b.number);
  return sorted.find((c) => c.status === "borrador") ?? sorted.at(-1) ?? null;
}

export const chapterStatusLabel: Record<ChapterStatus, string> = {
  publicado: "Publicado",
  borrador: "Borrador",
};

/** Estado del capítulo en la cabecera del editor, con los cambios sin publicar. */
export function chapterHeaderStatus(
  status: ChapterStatus,
  hasPendingChanges: boolean,
): string {
  const label = chapterStatusLabel[status];
  return status === "publicado" && hasPendingChanges
    ? `${label} · cambios sin publicar`
    : label;
}

/** Dónde abre `/estudio`: un capítulo, o el estado vacío si no hay nada que editar. */
export type StudioEntry =
  { kind: "chapter"; slug: string; chapterNumber: number } | { kind: "empty" };

/** El primer libro propio (en el orden del estante) que tenga capítulos. */
export function studioEntry(ownBooks: readonly Book[]): StudioEntry {
  for (const book of ownBooks) {
    const chapter = defaultStudioChapter(book);
    if (chapter) {
      return {
        kind: "chapter",
        slug: book.slug,
        chapterNumber: chapter.number,
      };
    }
  }
  return { kind: "empty" };
}

/** Campo del formulario de "Nuevo capítulo". */
export const NEW_CHAPTER_FIELDS = { bookSlug: "bookSlug" } as const;

export type NewChapterState =
  { status: "idle" } | { status: "error"; message: string };

export const IDLE_NEW_CHAPTER: NewChapterState = { status: "idle" };

/**
 * Segunda línea de un libro en "Mis libros": número, categoría y, mientras no tenga nada
 * publicado, "Sin publicar" (no se ve en la galería).
 */
export function ownBookDetails(book: OwnBook): string {
  const details = `Libro ${formatOrdinal(book.number)} · ${book.category}`;
  return publishedChapters(book).length > 0
    ? details
    : `${details} · Sin publicar`;
}
