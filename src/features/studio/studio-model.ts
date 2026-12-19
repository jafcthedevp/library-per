import type { Book, ChapterStatus, ChapterSummary } from "@/lib/domain/types";

/** Capítulo con el que abre el Estudio: el primer borrador, o el último si no hay. */
export function defaultStudioChapter(book: Book): ChapterSummary | null {
  const sorted = book.chapters.toSorted((a, b) => a.number - b.number);
  return sorted.find((c) => c.status === "borrador") ?? sorted.at(-1) ?? null;
}

export const chapterStatusLabel: Record<ChapterStatus, string> = {
  publicado: "Publicado",
  borrador: "Borrador",
};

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
