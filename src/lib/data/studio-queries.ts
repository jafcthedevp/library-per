/**
 * Consultas del Estudio (spec 0003, paso 3). A diferencia del catálogo, no filtran por
 * estado: devuelven publicados y borradores, y lo que de verdad llega lo decide RLS con
 * la sesión del cliente (el anónimo y el lector no ven borradores). Filtran por dueño:
 * el Estudio muestra solo los libros de quien escribe.
 */
import {
  BOOK_WITH_CHAPTERS,
  BOOK_WITH_STUDIO_CHAPTER,
  CatalogQueryError,
  toChapterContext,
} from "@/lib/data/catalog-queries";
import { toBook } from "@/lib/data/catalog-mappers";
import type { Json } from "@/lib/data/database.types";
import type { CatalogClient } from "@/lib/data/supabase";
import { parseChapterBlocks } from "@/lib/domain/chapter-blocks";
import type {
  Book,
  Chapter,
  ChapterBlock,
  ChapterQuote,
  OwnBook,
  PendingChapterChanges,
} from "@/lib/domain/types";

/** Un Quote del capítulo, como lo lista el Estudio. */
export interface StudioQuote extends ChapterQuote {
  /** El texto publicado ya no contiene el fragmento (`missing_since`). */
  fragmentMissing: boolean;
}

export interface StudioChapter {
  /** El libro, con todos sus capítulos visibles (sin texto) en orden. */
  book: OwnBook;
  /** El capítulo pedido, con su texto, esté publicado o no. */
  chapter: Chapter;
  /** Id de la fila del capítulo: el editor lo envía al guardar. */
  chapterId: string;
  /** Versión (`updated_at`) de la fila del capítulo. */
  updatedAt: string;
  /** Cambios sin publicar (solo un capítulo publicado puede tenerlos). */
  pending: PendingChapterChanges | null;
  /** Quotes del capítulo que el autor destaca, en el orden del feed (no los de lectores). */
  quotes: readonly StudioQuote[];
}

interface PendingChangesRow {
  title: string;
  blocks: Json;
  updated_at: string;
}

function toPendingChanges(
  row: PendingChangesRow,
  path: string,
): PendingChapterChanges {
  return {
    title: row.title,
    blocks: parseChapterBlocks(row.blocks, `${path}.blocks`),
    updatedAt: row.updated_at,
  };
}

/** Un libro con dueño siempre es propio (`books_owner_by_shelf`); si no, la base cambió. */
function toOwnBook(book: Book, query: string): OwnBook {
  if (book.shelf !== "mine") {
    throw new CatalogQueryError(query, {
      message: `el libro ${book.slug} tiene dueño pero no es propio`,
      code: "jf_inconsistent_book",
    });
  }
  return book;
}

/** Libros de `ownerId` con todos sus capítulos (sin texto), por posición. */
export async function queryStudioBooks(
  client: CatalogClient,
  ownerId: string,
): Promise<OwnBook[]> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_CHAPTERS)
    .eq("owner_id", ownerId)
    .order("position")
    .order("number", { referencedTable: "chapters" });
  if (error) throw new CatalogQueryError("queryStudioBooks", error);
  return data.map((row, index) =>
    toOwnBook(toBook(row, `books[${index}]`), "queryStudioBooks"),
  );
}

/**
 * Un libro de `ownerId` con todos sus capítulos y el texto SOLO del pedido, con su
 * versión y sus cambios sin publicar. `null` si no existe, es de otra persona o RLS
 * oculta el capítulo.
 */
export async function queryStudioChapter(
  client: CatalogClient,
  ownerId: string,
  slug: string,
  chapterNumber: number,
): Promise<StudioChapter | null> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_STUDIO_CHAPTER)
    .eq("slug", slug)
    .eq("owner_id", ownerId)
    .eq("current.number", chapterNumber)
    .not("current.quotes.feed_position", "is", null)
    .order("number", { referencedTable: "chapters" })
    .order("feed_position", { referencedTable: "current.quotes" })
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryStudioChapter", error);
  if (!data) return null;
  const context = toChapterContext(
    "queryStudioChapter",
    data,
    slug,
    chapterNumber,
  );
  const [current] = data.current;
  if (!context || !current) return null;
  return {
    book: toOwnBook(context.book, "queryStudioChapter"),
    chapter: context.chapter,
    chapterId: current.id,
    updatedAt: current.updated_at,
    pending: current.pending
      ? toPendingChanges(current.pending, "book.current.pending")
      : null,
    quotes: current.quotes.map((quote) => ({
      id: quote.id,
      text: quote.text,
      fragmentMissing: quote.missing_since !== null,
    })),
  };
}

/** ¿El perfil tiene el rol de autor? Lo usan las Server Actions del Estudio. */
export async function queryIsAuthor(
  client: CatalogClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryIsAuthor", error);
  return data?.role === "author";
}

/** Estado y versión actuales de un capítulo, para comprobarlos antes de escribir. */
export interface ChapterVersion {
  number: number;
  status: Chapter["status"];
  /** La de los cambios sin publicar si existen; si no, la de la fila del capítulo. */
  version: string;
  hasPendingChanges: boolean;
}

/** `null` si el capítulo no existe o quien pide no puede verlo. */
export async function queryChapterVersion(
  client: CatalogClient,
  chapterId: string,
): Promise<ChapterVersion | null> {
  const { data, error } = await client
    .from("chapters")
    .select("number, status, updated_at, pending:chapter_drafts(updated_at)")
    .eq("id", chapterId)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryChapterVersion", error);
  if (!data) return null;
  return {
    number: data.number,
    status: data.status,
    version: data.pending?.updated_at ?? data.updated_at,
    hasPendingChanges: data.pending !== null,
  };
}

/** Título, texto y versión de la fila de un capítulo (sin sus cambios sin publicar). */
export interface ChapterText {
  title: string;
  blocks: readonly ChapterBlock[];
  version: string;
}

export async function queryChapterText(
  client: CatalogClient,
  chapterId: string,
): Promise<ChapterText | null> {
  const { data, error } = await client
    .from("chapters")
    .select("title, blocks, updated_at")
    .eq("id", chapterId)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryChapterText", error);
  if (!data) return null;
  return {
    title: data.title,
    blocks: parseChapterBlocks(data.blocks, "chapter.blocks"),
    version: data.updated_at,
  };
}
