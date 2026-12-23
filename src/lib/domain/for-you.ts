/**
 * Reglas puras de Para ti (spec 0007): géneros favoritos, los Quotes ya vistos que se
 * mandan para pedir la página siguiente y el texto de cada motivo. La base repite los
 * límites (`reader_preferences`, `feed_for_you`); aquí se validan antes.
 */
import { isQuoteId } from "@/lib/domain/identifiers";
import {
  BOOK_CATEGORIES,
  type BookCategory,
  type FeedReason,
} from "@/lib/domain/types";

/** Quotes por página de Para ti y de Este libro. */
export const FOR_YOU_PAGE_SIZE = 20;

/** Cuántos Quotes ya vistos acepta `feed_for_you` (20 páginas). */
export const FOR_YOU_SEEN_LIMIT = 400;

/** Máximo de géneros favoritos (`check` de `reader_preferences`). */
export const MAX_FAVORITE_CATEGORIES = 3;

/** Motivos que solo salen de lo que hizo quien mira (seguidos, Me gusta, géneros). */
const PERSONAL_REASONS: ReadonlySet<FeedReason["kind"]> = new Set([
  "following",
  "liked-by",
  "category",
]);

/**
 * Si algún Quote llegó por algo que hizo quien mira. Si es así, ya tiene señales y no
 * hace falta preguntarle a la base para decidir la invitación de géneros.
 */
export function hasPersonalReason(reasons: readonly FeedReason[]): boolean {
  return reasons.some((reason) => PERSONAL_REASONS.has(reason.kind));
}

export function isBookCategory(value: unknown): value is BookCategory {
  return BOOK_CATEGORIES.some((category) => category === value);
}

export type FavoriteCategoriesResult =
  | { ok: true; categories: readonly BookCategory[] }
  | { ok: false; reason: "unknown-category" | "too-many" };

/**
 * Valida los géneros elegidos (las casillas de un formulario). Los repetidos cuentan una
 * vez; se devuelven en el orden de `BOOK_CATEGORIES`. Ninguno es válido.
 */
export function parseFavoriteCategories(
  values: readonly string[],
): FavoriteCategoriesResult {
  if (!values.every(isBookCategory)) {
    return { ok: false, reason: "unknown-category" };
  }
  const categories = BOOK_CATEGORIES.filter((category) =>
    values.includes(category),
  );
  if (categories.length > MAX_FAVORITE_CATEGORIES) {
    return { ok: false, reason: "too-many" };
  }
  return { ok: true, categories };
}

/**
 * Lee los Quotes ya vistos que llegan del cliente (una Server Action): una lista de ids
 * válidos dentro del tope. `null` si no lo es.
 */
export function parseSeenIds(raw: unknown): readonly string[] | null {
  if (!Array.isArray(raw) || raw.length > FOR_YOU_SEEN_LIMIT) return null;
  const ids: string[] = [];
  for (const value of raw) {
    if (typeof value !== "string" || !isQuoteId(value)) return null;
    ids.push(value);
  }
  return ids;
}

/** Los ya vistos más los de una página nueva, sin repetir y en orden de aparición. */
export function withSeen(
  seen: readonly string[],
  ids: readonly string[],
): readonly string[] {
  return [...new Set([...seen, ...ids])];
}

/**
 * ¿Se puede pedir otra página? Hace falta que la base haya dicho que hay más y que los ya
 * vistos (que viajan en la petición) no pasen del tope que acepta `feed_for_you`.
 */
export function canRequestMore(
  seenCount: number,
  baseHasMore: boolean,
): boolean {
  return baseHasMore && seenCount <= FOR_YOU_SEEN_LIMIT;
}

/** El texto del motivo, tal como se ve en pequeño sobre el Quote. */
export function feedReasonLabel(reason: FeedReason): string {
  switch (reason.kind) {
    case "following":
      return `Porque sigues a @${reason.username}`;
    case "liked-by":
      return `Le gustó a @${reason.username}`;
    case "category":
      return `Porque te gusta ${reason.category}`;
    case "featured":
      return "Destacado por el autor";
    case "popular":
      return "Popular esta semana";
    case "new":
      return "Nuevo";
    case "discover":
      return "Para descubrir";
  }
}
