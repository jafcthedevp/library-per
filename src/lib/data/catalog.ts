/**
 * Capa de acceso a datos. Es la ÚNICA puerta de la UI hacia los datos.
 *
 * El catálogo (libros, capítulos y Quotes) se lee de Supabase como anónimo y se
 * guarda en caché hasta 1 hora con la etiqueta `catalog` (spec 0002, "Lectura desde
 * Supabase"). Los parámetros de URL se validan antes de consultar.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { isBookSlug, isQuoteId } from "@/lib/domain/identifiers";
import type {
  Book,
  Chapter,
  Comment,
  CommentTarget,
  OwnBook,
  ReactionCounts,
  ShelfId,
  Thread,
} from "@/lib/domain/types";
import { CATALOG_TAG } from "@/lib/data/cache-tags";
import type { QuoteContext } from "@/lib/data/catalog-mappers";
import {
  queryAllBooks,
  queryBookBySlug,
  queryPublishedChapter,
  queryQuoteById,
  queryQuoteFeed,
  queryShelfBooks,
  type ChapterContext,
} from "@/lib/data/catalog-queries";
import { comments, emptyReactionCounts, threads } from "@/lib/data/fixtures";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

export type { ChapterContext, QuoteContext };

function anonClient() {
  return createAnonClient(readSupabasePublicEnv(process.env));
}

function cacheCatalog(): void {
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
}

export async function getShelfBooks(shelf: ShelfId): Promise<readonly Book[]> {
  "use cache";
  cacheCatalog();
  return queryShelfBooks(anonClient(), shelf);
}

export async function getAllBooks(): Promise<readonly Book[]> {
  "use cache";
  cacheCatalog();
  return queryAllBooks(anonClient());
}

async function cachedBookBySlug(slug: string): Promise<Book | null> {
  "use cache";
  cacheCatalog();
  return queryBookBySlug(anonClient(), slug);
}

export async function getBookBySlug(slug: string): Promise<Book | null> {
  if (!isBookSlug(slug)) return null;
  return cachedBookBySlug(slug);
}

async function cachedPublishedChapter(
  slug: string,
  chapterNumber: number,
): Promise<ChapterContext | null> {
  "use cache";
  cacheCatalog();
  return queryPublishedChapter(anonClient(), slug, chapterNumber);
}

/** Devuelve el capítulo solo si está publicado: los borradores no son públicos. */
export async function getPublishedChapter(
  slug: string,
  chapterNumber: number,
): Promise<ChapterContext | null> {
  if (!isBookSlug(slug)) return null;
  return cachedPublishedChapter(slug, chapterNumber);
}

export interface StudioContext {
  book: OwnBook;
  chapter: Chapter;
  ownBooks: readonly OwnBook[];
}

function isOwnBook(book: Book): book is OwnBook {
  return book.shelf === "mine";
}

/**
 * Capítulo para el Estudio del autor.
 * Hasta que exista la sesión del autor (spec 0003) solo lee lo publicado, como
 * cualquier visitante: los borradores llegan con la lectura autenticada.
 */
export async function getStudioChapter(
  slug: string,
  chapterNumber: number,
): Promise<StudioContext | null> {
  const context = await getPublishedChapter(slug, chapterNumber);
  if (!context) return null;
  const { book, chapter } = context;
  if (!isOwnBook(book)) return null;
  const ownBooks = (await getShelfBooks("mine")).filter(isOwnBook);
  return { book, chapter, ownBooks };
}

/** Quotes cuyo capítulo está publicado, en el orden del feed. */
export async function getQuoteFeed(): Promise<readonly QuoteContext[]> {
  "use cache";
  cacheCatalog();
  return queryQuoteFeed(anonClient());
}

async function cachedQuoteById(id: string): Promise<QuoteContext | null> {
  "use cache";
  cacheCatalog();
  return queryQuoteById(anonClient(), id);
}

export async function getQuoteById(id: string): Promise<QuoteContext | null> {
  if (!isQuoteId(id)) return null;
  return cachedQuoteById(id);
}

// Pendiente (spec 0002, paso 3): comentarios, hilos y reacciones desde Supabase.
// Hasta entonces la maqueta usa el mismo conjunto para cualquier destino.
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
