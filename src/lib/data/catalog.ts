/**
 * Capa de acceso a datos. Es la ÚNICA puerta de la UI hacia los datos.
 *
 * Hoy lee de `fixtures.ts`; con Supabase cambia la implementación de estas
 * funciones y sus firmas se mantienen (spec 0002, "Lectura desde Supabase").
 */
import type {
  Book,
  BookInfo,
  Chapter,
  ChapterSummary,
  Comment,
  CommentTarget,
  OwnBook,
  Quote,
  ReactionCounts,
  ShelfId,
  Thread,
} from "@/lib/domain/types";
import {
  comments,
  emptyReactionCounts,
  fixtureBooks,
  quotes,
  threads,
  type FixtureBook,
} from "@/lib/data/fixtures";

export interface ChapterContext {
  book: Book;
  /** El capítulo pedido, con su texto. */
  chapter: Chapter;
  /** Capítulos publicados del libro, en orden y sin texto. */
  chapters: readonly ChapterSummary[];
  /** Posición (desde 1) del capítulo entre los publicados. */
  position: number;
}

export interface QuoteContext {
  quote: Quote;
  book: BookInfo;
  chapter: ChapterSummary;
}

function toChapterSummary(chapter: Chapter): ChapterSummary {
  return {
    number: chapter.number,
    title: chapter.title,
    status: chapter.status,
    wordCount: chapter.wordCount,
  };
}

function toBook(fixture: FixtureBook): Book {
  return { ...fixture, chapters: fixture.chapters.map(toChapterSummary) };
}

function toBookInfo(fixture: FixtureBook): BookInfo {
  const { chapters: _chapters, ...info } = fixture;
  return info;
}

function isOwnFixture(
  fixture: FixtureBook,
): fixture is Extract<FixtureBook, { shelf: "mine" }> {
  return fixture.shelf === "mine";
}

function findFixture(slug: string): FixtureBook | undefined {
  return fixtureBooks.find((book) => book.slug === slug);
}

/** Capítulos publicados, con su texto, ordenados por número. */
function publishedFixtureChapters(fixture: FixtureBook): Chapter[] {
  return fixture.chapters
    .filter((chapter) => chapter.status === "publicado")
    .toSorted((a, b) => a.number - b.number);
}

export async function getShelfBooks(shelf: ShelfId): Promise<readonly Book[]> {
  return fixtureBooks.filter((book) => book.shelf === shelf).map(toBook);
}

export async function getAllBooks(): Promise<readonly Book[]> {
  return fixtureBooks.map(toBook);
}

export async function getBookBySlug(slug: string): Promise<Book | null> {
  const fixture = findFixture(slug);
  return fixture ? toBook(fixture) : null;
}

/** Devuelve el capítulo solo si está publicado: los borradores no son públicos. */
export async function getPublishedChapter(
  slug: string,
  chapterNumber: number,
): Promise<ChapterContext | null> {
  const fixture = findFixture(slug);
  if (!fixture) return null;
  const published = publishedFixtureChapters(fixture);
  const index = published.findIndex((c) => c.number === chapterNumber);
  const chapter = published[index];
  if (!chapter) return null;
  return {
    book: toBook(fixture),
    chapter,
    chapters: published.map(toChapterSummary),
    position: index + 1,
  };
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
  const ownFixtures = fixtureBooks.filter(isOwnFixture);
  const fixture = ownFixtures.find((b) => b.slug === slug);
  const chapter = fixture?.chapters.find((c) => c.number === chapterNumber);
  if (!fixture || !chapter) return null;
  return {
    book: { ...fixture, chapters: fixture.chapters.map(toChapterSummary) },
    chapter,
    ownBooks: ownFixtures.map((own) => ({
      ...own,
      chapters: own.chapters.map(toChapterSummary),
    })),
  };
}

function toQuoteContext(quote: Quote): QuoteContext | null {
  const fixture = findFixture(quote.bookSlug);
  if (!fixture) return null;
  const chapter = publishedFixtureChapters(fixture).find(
    (c) => c.number === quote.chapterNumber,
  );
  if (!chapter) return null;
  return {
    quote,
    book: toBookInfo(fixture),
    chapter: toChapterSummary(chapter),
  };
}

/** Quotes cuyo capítulo está publicado, en el orden del feed. */
export async function getQuoteFeed(): Promise<readonly QuoteContext[]> {
  return quotes
    .map(toQuoteContext)
    .filter((context): context is QuoteContext => context !== null);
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
