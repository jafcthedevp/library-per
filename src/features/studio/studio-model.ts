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
