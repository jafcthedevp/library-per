import {
  REACTION_KINDS,
  type CommentTarget,
  type ReactionKind,
  type ReactionTarget,
} from "@/lib/domain/types";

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

/**
 * Marca de tiempo como la devuelve PostgREST (`2026-12-19T23:55:56.123456+00:00`). El
 * Estudio la usa como versión de un capítulo: se envía de vuelta tal cual al guardar.
 */
const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/u;

export function isTimestamp(value: string): boolean {
  return TIMESTAMP.test(value) && !Number.isNaN(Date.parse(value));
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
    case "thread":
      return isBookSlug(target.bookSlug) && isUuid(target.threadId);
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

/** Una de las reacciones que existen (`reaction_kind` en la base). */
export function isReactionKind(value: unknown): value is ReactionKind {
  return REACTION_KINDS.some((kind) => kind === value);
}

/**
 * Lee un destino de reacción que llega del cliente (argumento de una Server Action).
 * Devuelve `null` si la forma no es exacta o los identificadores están mal formados.
 */
export function parseReactionTarget(value: unknown): ReactionTarget | null {
  if (typeof value !== "object" || value === null || !("kind" in value)) {
    return null;
  }
  const keys = Object.keys(value).sort().join(",");
  if (
    value.kind === "book" &&
    keys === "bookSlug,kind" &&
    "bookSlug" in value &&
    typeof value.bookSlug === "string"
  ) {
    const target = { kind: "book", bookSlug: value.bookSlug } as const;
    return isValidReactionTarget(target) ? target : null;
  }
  if (
    value.kind === "chapter" &&
    keys === "bookSlug,chapterNumber,kind" &&
    "bookSlug" in value &&
    typeof value.bookSlug === "string" &&
    "chapterNumber" in value &&
    typeof value.chapterNumber === "number"
  ) {
    const target = {
      kind: "chapter",
      bookSlug: value.bookSlug,
      chapterNumber: value.chapterNumber,
    } as const;
    return isValidReactionTarget(target) ? target : null;
  }
  return null;
}
