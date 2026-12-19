/**
 * Etiquetas de caché de los datos (spec 0002, "Caché"). Las usan `catalog.ts` al
 * guardar y quien invalida: el Estudio al publicar, `POST /api/cache/refresh` y, con
 * 0003, cada escritura de la comunidad.
 */
import type { CommentTarget } from "@/lib/domain/types";

/** Libros, capítulos y Quotes: cambian poco y solo los escribe el autor. */
export const CATALOG_TAG = "catalog";

/** Comentarios de un destino (libro, capítulo, Quote o hilo). */
export function commentsTag(target: CommentTarget): string {
  switch (target.kind) {
    case "book":
      return `comments:book:${target.bookSlug}`;
    case "chapter":
      return `comments:chapter:${target.bookSlug}:${target.chapterNumber}`;
    case "quote":
      return `comments:quote:${target.quoteId}`;
    case "thread":
      return `comments:thread:${target.threadId}`;
  }
}

/** Hilos de un libro: la lista (con el número de respuestas) y la página de cada uno. */
export function threadsTag(bookSlug: string): string {
  return `threads:${bookSlug}`;
}

/** Recuento de reacciones de un libro. */
export function reactionsTag(bookSlug: string): string {
  return `reactions:${bookSlug}`;
}
