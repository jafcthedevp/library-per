/**
 * Escrituras del Estudio (spec 0004, parte 1). Reciben el cliente CON la sesión del
 * autor: las funciones de la base (`create_own_book`, `create_own_chapter`,
 * `save_chapter`) ponen el dueño, la posición, el slug y el número, eligen dónde se
 * guarda el texto y comprueban la versión; RLS comprueba que el libro es suyo. No lanzan
 * por errores de la base: los devuelven para que la Server Action los traduzca.
 */
import type {
  DatabaseErrorInfo,
  WriteResult,
} from "@/lib/data/community-writes";
import type { Json } from "@/lib/data/database.types";
import type { CatalogClient } from "@/lib/data/supabase";
import {
  isBookSlug,
  isChapterNumber,
  isTimestamp,
} from "@/lib/domain/identifiers";
import type { ChapterBlock, HexColor, OwnCategory } from "@/lib/domain/types";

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

/** Los bloques como los guarda la columna `blocks` (lo inverso de `parseChapterBlocks`). */
export function chapterBlocksToJson(blocks: readonly ChapterBlock[]): Json {
  return blocks.map((block): Json => {
    switch (block.kind) {
      case "paragraph":
      case "heading":
        return { kind: block.kind, text: block.text };
      case "verse":
        return { kind: block.kind, lines: [...block.lines] };
      case "quote":
        return { kind: block.kind, quoteId: block.quoteId, text: block.text };
      case "scene-break":
        return { kind: block.kind };
    }
  });
}

export interface ChapterSave {
  chapterId: string;
  title: string;
  blocks: readonly ChapterBlock[];
  /** Versión (`updated_at`) que vio el editor de la fila que edita. */
  expectedVersion: string;
}

/**
 * Guarda el título y el texto: en la fila del capítulo si es borrador, o en sus cambios
 * sin publicar si está publicado (lo decide la base). Devuelve la nueva versión. Si la
 * versión no coincide, la base responde `jf_stale_chapter` y no escribe nada.
 */
export async function saveChapter(
  client: CatalogClient,
  save: ChapterSave,
): Promise<WriteResult<string>> {
  const { data, error } = await client.rpc("save_chapter", {
    p_chapter_id: save.chapterId,
    p_title: save.title,
    p_blocks: chapterBlocksToJson(save.blocks),
    p_expected_updated_at: save.expectedVersion,
  });
  if (error) return { ok: false, error };
  if (!isTimestamp(data)) {
    return { ok: false, error: unexpectedResult("save_chapter") };
  }
  return { ok: true, value: data };
}
