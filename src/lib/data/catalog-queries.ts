/**
 * Consultas del catálogo a Supabase (spec 0002, "Consultas"). Cada función hace UNA
 * petición, pide solo las columnas que usa y filtra y ordena en la base. No sabe de
 * caché ni de Next: `catalog.ts` las envuelve. Recibe el cliente para poder probarlas
 * contra la base real (`*.db.test.ts`).
 */
import type { Book, ShelfId } from "@/lib/domain/types";
import {
  toBook,
  toBookInfo,
  toChapter,
  toChapterSummary,
  toQuoteContext,
  toQuotePageContext,
  type BookWithChaptersRow,
  type ChapterRow,
  type QuoteContext,
  type QuotePageContext,
} from "@/lib/data/catalog-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import type { Chapter, ChapterQuote, ChapterSummary } from "@/lib/domain/types";

const BOOK_INFO =
  "id, slug, shelf, position, title, hook, synopsis, category, cover_color, status, updated_at, classic_author_name, classic_author_born, classic_author_died, source_url, source_revision";
const CHAPTER_SUMMARY = "number, title, status, word_count";

/** Libro con la lista de sus capítulos (sin texto). También lo usa el Estudio. */
export const BOOK_WITH_CHAPTERS =
  `${BOOK_INFO}, chapters(${CHAPTER_SUMMARY})` as const;
/**
 * Lo mismo más el capítulo pedido con su texto, bajo el alias `current`, y sus Quotes
 * del feed (el lector ancla cada uno en su párrafo).
 */
const BOOK_WITH_READER_CHAPTER =
  `${BOOK_INFO}, chapters(${CHAPTER_SUMMARY}), current:chapters(${CHAPTER_SUMMARY}, blocks, quotes(id, text))` as const;
/**
 * Lo mismo para el editor del Estudio: el capítulo pedido trae además su id, su versión
 * (`updated_at`), sus cambios sin publicar (`chapter_drafts`, uno a uno) y todos sus
 * Quotes del feed, también los que ya no se encuentran.
 */
export const BOOK_WITH_STUDIO_CHAPTER =
  `${BOOK_INFO}, chapters(${CHAPTER_SUMMARY}), current:chapters(${CHAPTER_SUMMARY}, blocks, id, updated_at, pending:chapter_drafts(title, blocks, updated_at), quotes(id, text, missing_since))` as const;
const QUOTE_WITH_CONTEXT =
  `id, text, missing_since, chapter:chapters!inner(${CHAPTER_SUMMARY}, book:books!inner(${BOOK_INFO}))` as const;
/** `quotes` llega a `profiles` también por los Me gusta: la clave foránea dice cuál. */
export const QUOTE_PAGE =
  `${QUOTE_WITH_CONTEXT}, feed_position, hidden_at, owner:profiles!quotes_owner_id_fkey(id, username)` as const;

/** Lo que el lector ve como "publicado"; RLS ya oculta los borradores al anónimo. */
export const PUBLISHED = "publicado";

export class CatalogQueryError extends Error {
  constructor(
    readonly query: string,
    cause: { message: string; code: string },
  ) {
    super(`${query}: ${cause.message} (${cause.code})`);
    this.name = "CatalogQueryError";
  }
}

export interface ChapterContext {
  book: Book;
  /** El capítulo pedido, con su texto. */
  chapter: Chapter;
  /** Capítulos publicados del libro, en orden y sin texto. */
  chapters: readonly ChapterSummary[];
  /** Posición (desde 1) del capítulo entre los publicados. */
  position: number;
}

/** El capítulo del lector: además, sus Quotes del feed cuyo fragmento sigue en el texto. */
export interface PublishedChapterContext extends ChapterContext {
  /** En el orden del feed. */
  quotes: readonly ChapterQuote[];
}

/** Libros de un estante con sus capítulos publicados (sin texto), por posición. */
export async function queryShelfBooks(
  client: CatalogClient,
  shelf: ShelfId,
): Promise<Book[]> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_CHAPTERS)
    .eq("shelf", shelf)
    .eq("chapters.status", PUBLISHED)
    .order("position")
    .order("number", { referencedTable: "chapters" });
  if (error) throw new CatalogQueryError("queryShelfBooks", error);
  return data.map((row, index) => toBook(row, `books[${index}]`));
}

/** Todos los libros (para `generateStaticParams`), por estante y posición. */
export async function queryAllBooks(client: CatalogClient): Promise<Book[]> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_CHAPTERS)
    .eq("chapters.status", PUBLISHED)
    .order("shelf")
    .order("position")
    .order("number", { referencedTable: "chapters" });
  if (error) throw new CatalogQueryError("queryAllBooks", error);
  return data.map((row, index) => toBook(row, `books[${index}]`));
}

export async function queryBookBySlug(
  client: CatalogClient,
  slug: string,
): Promise<Book | null> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_CHAPTERS)
    .eq("slug", slug)
    .eq("chapters.status", PUBLISHED)
    .order("number", { referencedTable: "chapters" })
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryBookBySlug", error);
  return data ? toBook(data) : null;
}

/**
 * Un libro con la lista de sus capítulos publicados y el texto SOLO del capítulo
 * pedido (embebido con alias y filtro), con sus Quotes del feed encontrados: los de
 * lectores (sin `feed_position`) enlazan con un fragmento de texto (spec 0006) y no se
 * anclan. `null` si no existe o no está publicado.
 */
export async function queryPublishedChapter(
  client: CatalogClient,
  slug: string,
  chapterNumber: number,
): Promise<PublishedChapterContext | null> {
  const { data, error } = await client
    .from("books")
    .select(BOOK_WITH_READER_CHAPTER)
    .eq("slug", slug)
    .eq("chapters.status", PUBLISHED)
    .eq("current.status", PUBLISHED)
    .eq("current.number", chapterNumber)
    .is("current.quotes.missing_since", null)
    .not("current.quotes.feed_position", "is", null)
    .order("number", { referencedTable: "chapters" })
    .order("feed_position", { referencedTable: "current.quotes" })
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryPublishedChapter", error);
  if (!data) return null;
  const context = toChapterContext(
    "queryPublishedChapter",
    data,
    slug,
    chapterNumber,
  );
  const [current] = data.current;
  if (!context || !current) return null;
  return {
    ...context,
    quotes: current.quotes.map(({ id, text }) => ({ id, text })),
  };
}

/** Fila de un libro con el capítulo pedido bajo el alias `current`. */
export interface BookWithCurrentChapterRow extends BookWithChaptersRow {
  current: readonly ChapterRow[];
}

/**
 * Arma el contexto de un capítulo a partir de la fila del libro. `null` si el capítulo
 * pedido no vino (no existe o RLS lo oculta). `query` nombra la consulta en los errores.
 */
export function toChapterContext(
  query: string,
  row: BookWithCurrentChapterRow,
  slug: string,
  chapterNumber: number,
): ChapterContext | null {
  const [current, ...extra] = row.current;
  if (!current) return null;
  if (extra.length > 0) {
    throw new CatalogQueryError(query, {
      message: `el capítulo ${chapterNumber} de ${slug} aparece repetido`,
      code: "jf_duplicate_chapter",
    });
  }
  const chapters = row.chapters.map((chapterRow, index) =>
    toChapterSummary(chapterRow, `book.chapters[${index}]`),
  );
  const position = chapters.findIndex((c) => c.number === chapterNumber) + 1;
  if (position === 0) {
    throw new CatalogQueryError(query, {
      message: `el capítulo ${chapterNumber} de ${slug} no está en la lista de capítulos`,
      code: "jf_inconsistent_chapter",
    });
  }
  return {
    book: { ...toBookInfo(row), chapters },
    chapter: toChapter(current, "book.current"),
    chapters,
    position,
  };
}

/**
 * Los Quotes que el autor destaca (con `feed_position`) cuyo capítulo está publicado, en
 * el orden del feed. Los de lectores van en su perfil y en Siguiendo (spec 0006).
 */
export async function queryQuoteFeed(
  client: CatalogClient,
): Promise<QuoteContext[]> {
  const { data, error } = await client
    .from("quotes")
    .select(QUOTE_WITH_CONTEXT)
    .eq("chapter.status", PUBLISHED)
    .not("feed_position", "is", null)
    .order("feed_position");
  if (error) throw new CatalogQueryError("queryQuoteFeed", error);
  return data.map((row, index) => toQuoteContext(row, `quotes[${index}]`));
}

/**
 * Un Quote visible de un capítulo publicado, sea del feed o de un lector. Con la sesión de
 * su dueño o del autor, también si está oculto.
 */
export async function queryQuoteById(
  client: CatalogClient,
  id: string,
): Promise<QuotePageContext | null> {
  const { data, error } = await client
    .from("quotes")
    .select(QUOTE_PAGE)
    .eq("id", id)
    .eq("chapter.status", PUBLISHED)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryQuoteById", error);
  return data ? toQuotePageContext(data) : null;
}
