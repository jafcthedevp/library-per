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
export function isQuoteId(value: string): boolean {
  return UUID.test(value);
}
