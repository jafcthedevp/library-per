import type { CommentTarget, ReactionTarget } from "@/lib/domain/types";

/**
 * Formatos de los identificadores que llegan en la URL. Se validan antes de consultar
 * la base: un valor que no cumple el formato responde 404 sin llegar a Supabase.
 */

/** Mismo formato que el check `books.slug` de la base: `tradiciones-peruanas`. */
const BOOK_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const BOOK_SLUG_MAX_LENGTH = 120;

/** Los Quotes usan `uuid` como clave primaria. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

export function isBookSlug(value: string): boolean {
  return value.length <= BOOK_SLUG_MAX_LENGTH && BOOK_SLUG.test(value);
}

/** Acepta el UUID en minúsculas, como lo devuelve Postgres y como se arman las rutas. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Los Quotes, comentarios e hilos usan `uuid` como clave primaria. */
export function isQuoteId(value: string): boolean {
  return isUuid(value);
}

/** Número de capítulo: entero de 1 a 9999 (el mismo rango que acepta la URL). */
export function isChapterNumber(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 9999;
}

/** Un destino de comentarios con identificadores bien formados. */
export function isValidCommentTarget(target: CommentTarget): boolean {
  switch (target.kind) {
    case "book":
      return isBookSlug(target.bookSlug);
    case "chapter":
      return (
        isBookSlug(target.bookSlug) && isChapterNumber(target.chapterNumber)
      );
    case "quote":
      return isQuoteId(target.quoteId);
  }
}

/** Un destino de reacciones con identificadores bien formados. */
export function isValidReactionTarget(target: ReactionTarget): boolean {
  switch (target.kind) {
    case "book":
      return isBookSlug(target.bookSlug);
    case "chapter":
      return (
        isBookSlug(target.bookSlug) && isChapterNumber(target.chapterNumber)
      );
  }
}
