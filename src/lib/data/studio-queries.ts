/**
 * Consultas del Estudio (spec 0003, paso 3). A diferencia del catálogo, no filtran por
 * estado: devuelven publicados y borradores, y lo que de verdad llega lo decide RLS con
 * la sesión del cliente (el anónimo y el lector no ven borradores). Filtran por dueño:
 * el Estudio muestra solo los libros de quien escribe.
 */
import {
  BOOK_WITH_CHAPTERS,
  BOOK_WITH_CURRENT_CHAPTER,
  CatalogQueryError,
  toChapterContext,
} from "@/lib/data/catalog-queries";
import { toBook } from "@/lib/data/catalog-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import type { Book, Chapter, OwnBook } from "@/lib/domain/types";

export interface StudioChapter {
  /** El libro, con todos sus capítulos visibles (sin texto) en orden. */
  book: OwnBook;
  /** El capítulo pedido, con su texto, esté publicado o no. */
  chapter: Chapter;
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
 * Un libro de `ownerId` con todos sus capítulos y el texto SOLO del pedido. `null` si
 * no existe, es de otra persona o RLS oculta el capítulo.
 */
export async function queryStudioChapter(
  client: CatalogClient,
  ownerId: string,
  slug: string,
  chapterNumber: number,
): Promise<StudioChapter | null> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_CURRENT_CHAPTER)
    .eq("slug", slug)
    .eq("owner_id", ownerId)
    .eq("current.number", chapterNumber)
    .order("number", { referencedTable: "chapters" })
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryStudioChapter", error);
  if (!data) return null;
  const context = toChapterContext(
    "queryStudioChapter",
    data,
    slug,
    chapterNumber,
  );
  if (!context) return null;
  return {
    book: toOwnBook(context.book, "queryStudioChapter"),
    chapter: context.chapter,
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
