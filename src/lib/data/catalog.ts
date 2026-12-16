/**
 * Capa de acceso a datos. Es la ÚNICA puerta de la UI hacia los datos.
 *
 * Hoy lee de `fixtures.ts`; cuando se conecte Supabase, solo cambia la
 * implementación de estas funciones y sus firmas se mantienen.
 */
import { publishedChapters } from "@/lib/domain/books";
import type {
  Book,
  Chapter,
  Comment,
  CommentTarget,
  OwnBook,
  Quote,
  ReactionCounts,
  ShelfId,
  Thread,
} from "@/lib/domain/types";
import {
  books,
  comments,
  emptyReactionCounts,
  quotes,
  threads,
} from "@/lib/data/fixtures";

export interface ChapterContext {
  book: Book;
  chapter: Chapter;
  /** Capítulos publicados del libro, en orden. */
  chapters: readonly Chapter[];
  /** Posición (desde 1) del capítulo entre los publicados. */
  position: number;
}

export interface QuoteContext {
  quote: Quote;
  book: Book;
  chapter: Chapter;
}

export async function getShelfBooks(shelf: ShelfId): Promise<readonly Book[]> {
  return books.filter((book) => book.shelf === shelf);
}

export async function getAllBooks(): Promise<readonly Book[]> {
  return books;
}

export async function getBookBySlug(slug: string): Promise<Book | null> {
  return books.find((book) => book.slug === slug) ?? null;
}

/** Devuelve el capítulo solo si está publicado: los borradores no son públicos. */
export async function getPublishedChapter(
  slug: string,
  chapterNumber: number,
): Promise<ChapterContext | null> {
  const book = await getBookBySlug(slug);
  if (!book) return null;
  const chapters = publishedChapters(book);
  const index = chapters.findIndex((c) => c.number === chapterNumber);
  const chapter = chapters[index];
  if (!chapter) return null;
  return { book, chapter, chapters, position: index + 1 };
}

export interface StudioContext {
  book: OwnBook;
  chapter: Chapter;
  ownBooks: readonly OwnBook[];
}

/**
 * Capítulo para el Estudio del autor, incluidos los borradores.
 * PRIVADO: cuando exista autenticación, solo el autor puede llamar a esto
 * (docs/specs/0003-autenticacion.md).
 */
export async function getStudioChapter(
  slug: string,
  chapterNumber: number,
): Promise<StudioContext | null> {
  const ownBooks = books.filter(
    (book): book is OwnBook => book.shelf === "mine",
  );
  const book = ownBooks.find((b) => b.slug === slug);
  const chapter = book?.chapters.find((c) => c.number === chapterNumber);
  if (!book || !chapter) return null;
  return { book, chapter, ownBooks };
}

async function toQuoteContext(quote: Quote): Promise<QuoteContext | null> {
  const context = await getPublishedChapter(
    quote.bookSlug,
    quote.chapterNumber,
  );
  if (!context) return null;
  return { quote, book: context.book, chapter: context.chapter };
}

/** Quotes cuyo capítulo está publicado, en el orden del feed. */
export async function getQuoteFeed(): Promise<readonly QuoteContext[]> {
  const contexts = await Promise.all(quotes.map(toQuoteContext));
  return contexts.filter(
    (context): context is QuoteContext => context !== null,
  );
}

export async function getQuoteById(id: string): Promise<QuoteContext | null> {
  const quote = quotes.find((q) => q.id === id);
  return quote ? toQuoteContext(quote) : null;
}

// Pendiente (spec 0002): con Supabase se filtra por `target`. La maqueta usa el
// mismo conjunto de comentarios, hilos y reacciones para cualquier destino.
export async function getComments(
  _target: CommentTarget,
): Promise<readonly Comment[]> {
  return comments;
}

export async function getThreads(
  _target: CommentTarget,
): Promise<readonly Thread[]> {
  return threads;
}

export async function getReactionCounts(
  _bookSlug: string,
): Promise<ReactionCounts> {
  return emptyReactionCounts;
}
