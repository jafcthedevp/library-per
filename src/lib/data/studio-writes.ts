/**
 * Escrituras del Estudio (spec 0004, parte 1). Reciben el cliente CON la sesión del
 * autor: las funciones de la base (`create_own_book`, `create_own_chapter`) ponen el
 * dueño, la posición, el slug y el número, y RLS comprueba que el libro es suyo. No
 * lanzan por errores de la base: los devuelven para que la Server Action los traduzca.
 */
import type {
  DatabaseErrorInfo,
  WriteResult,
} from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import { isBookSlug, isChapterNumber } from "@/lib/domain/identifiers";
import type { HexColor, OwnCategory } from "@/lib/domain/types";

export interface OwnBookDraft {
  title: string;
  hook: string;
  synopsis: string;
  category: OwnCategory;
  coverColor: HexColor;
  /** Slug propuesto; la base añade `-2`, `-3`… si está ocupado. */
  baseSlug: string;
}

/** La base respondió algo que no es lo que promete la función (la base cambió). */
function unexpectedResult(operation: string): DatabaseErrorInfo {
  return {
    code: "jf_unexpected_result",
    message: `${operation}: respuesta inesperada`,
  };
}

/** Crea el libro (con su capítulo 1 en borrador) y devuelve el slug elegido. */
export async function createOwnBook(
  client: CatalogClient,
  book: OwnBookDraft,
): Promise<WriteResult<string>> {
  const { data, error } = await client.rpc("create_own_book", {
    p_title: book.title,
    p_hook: book.hook,
    p_synopsis: book.synopsis,
    p_category: book.category,
    p_cover_color: book.coverColor,
    p_base_slug: book.baseSlug,
  });
  if (error) return { ok: false, error };
  if (!isBookSlug(data)) {
    return { ok: false, error: unexpectedResult("create_own_book") };
  }
  return { ok: true, value: data };
}

/** Añade un capítulo en borrador al final del libro y devuelve su número. */
export async function createOwnChapter(
  client: CatalogClient,
  bookSlug: string,
): Promise<WriteResult<number>> {
  const { data, error } = await client.rpc("create_own_chapter", {
    p_book_slug: bookSlug,
  });
  if (error) return { ok: false, error };
  if (!isChapterNumber(data)) {
    return { ok: false, error: unexpectedResult("create_own_chapter") };
  }
  return { ok: true, value: data };
}
