/**
 * Capa de acceso a datos. Es la ÚNICA puerta de la UI hacia los datos.
 *
 * Todo se lee de Supabase como anónimo (spec 0002, "Lectura desde Supabase"):
 * - El catálogo (libros, capítulos y Quotes), en caché hasta 1 hora con la etiqueta
 *   `catalog`.
 * - La comunidad (comentarios, hilos y reacciones), en caché de minutos con una
 *   etiqueta por destino, para que las escrituras de 0003 la refresquen al momento.
 * Los parámetros de URL se validan antes de consultar.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  isBookSlug,
  isQuoteId,
  isUuid,
  isValidCommentTarget,
} from "@/lib/domain/identifiers";
import type {
  Book,
  Comment,
  CommentTarget,
  LimitedList,
  ReactionCounts,
  ShelfId,
  Thread,
  ThreadDetail,
} from "@/lib/domain/types";
import {
  CATALOG_TAG,
  commentsTag,
  profileTag,
  quoteTag,
  reactionsTag,
  threadsTag,
} from "@/lib/data/cache-tags";
import type {
  QuoteContext,
  QuotePageContext,
} from "@/lib/data/catalog-mappers";
import {
  queryAllBooks,
  queryBookBySlug,
  queryPublishedChapter,
  queryQuoteById,
  queryQuoteFeed,
  queryShelfBooks,
  type PublishedChapterContext,
} from "@/lib/data/catalog-queries";
import { queryForYou } from "@/lib/data/feed-queries";
import type { ForYouPage } from "@/lib/data/feed-mappers";
import {
  queryComments,
  queryReactionCounts,
  queryThread,
  queryThreads,
} from "@/lib/data/community-queries";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

export type { PublishedChapterContext, QuoteContext, QuotePageContext };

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
): Promise<PublishedChapterContext | null> {
  "use cache";
  cacheCatalog();
  return queryPublishedChapter(anonClient(), slug, chapterNumber);
}

/** Devuelve el capítulo solo si está publicado: los borradores no son públicos. */
export async function getPublishedChapter(
  slug: string,
  chapterNumber: number,
): Promise<PublishedChapterContext | null> {
  if (!isBookSlug(slug)) return null;
  return cachedPublishedChapter(slug, chapterNumber);
}

/** Los Quotes que el autor destaca, con el capítulo publicado y en el orden del feed. */
export async function getQuoteFeed(): Promise<readonly QuoteContext[]> {
  "use cache";
  cacheCatalog();
  return queryQuoteFeed(anonClient());
}

/**
 * La primera página de Para ti sin sesión (spec 0007): igual para todos. Minutos y no
 * horas, porque la popularidad y la novedad cambian solas; el catálogo la refresca al
 * cambiar los destacados.
 */
export async function getForYouForEveryone(): Promise<ForYouPage> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return queryForYou(anonClient(), { seen: [], bookId: null });
}

async function cachedQuoteById(id: string): Promise<QuotePageContext | null> {
  "use cache";
  cacheCatalog();
  cacheTag(quoteTag(id));
  const context = await queryQuoteById(anonClient(), id);
  // Enlaza al perfil de su dueño: si cambia de `@usuario`, el enlace también.
  if (context !== null) cacheTag(profileTag(context.owner.id));
  return context;
}

export async function getQuoteById(
  id: string,
): Promise<QuotePageContext | null> {
  if (!isQuoteId(id)) return null;
  return cachedQuoteById(id);
}

function cacheCommunity(tag: string): void {
  cacheLife("minutes");
  cacheTag(tag);
}

async function cachedComments(
  target: CommentTarget,
): Promise<LimitedList<Comment>> {
  "use cache";
  cacheCommunity(commentsTag(target));
  return queryComments(anonClient(), target);
}

/**
 * Comentarios raíz de un destino con sus respuestas (máximo 50). Las páginas lo
 * llaman después de comprobar que el destino existe; un destino mal formado es un
 * error de programación, no una lista vacía.
 */
export async function getComments(
  target: CommentTarget,
): Promise<LimitedList<Comment>> {
  if (!isValidCommentTarget(target)) {
    throw new RangeError(
      `Destino de comentarios inválido: ${JSON.stringify(target)}`,
    );
  }
  return cachedComments(target);
}

async function cachedThreads(bookSlug: string): Promise<LimitedList<Thread>> {
  "use cache";
  cacheCommunity(threadsTag(bookSlug));
  return queryThreads(anonClient(), bookSlug);
}

/** Hilos del libro, del más nuevo al más antiguo (máximo 50). */
export async function getThreads(
  bookSlug: string,
): Promise<LimitedList<Thread>> {
  if (!isBookSlug(bookSlug)) {
    throw new RangeError(`Slug de libro inválido: ${bookSlug}`);
  }
  return cachedThreads(bookSlug);
}

async function cachedThread(
  bookSlug: string,
  threadId: string,
): Promise<ThreadDetail | null> {
  "use cache";
  cacheCommunity(threadsTag(bookSlug));
  return queryThread(anonClient(), bookSlug, threadId);
}

/**
 * Un hilo del libro para su página, o `null` si no existe, es de otro libro o está
 * oculto. Comparte la etiqueta de la lista: editarlo o borrarlo refresca las dos.
 */
export async function getThread(
  bookSlug: string,
  threadId: string,
): Promise<ThreadDetail | null> {
  if (!isBookSlug(bookSlug) || !isUuid(threadId)) return null;
  return cachedThread(bookSlug, threadId);
}

async function cachedReactionCounts(bookSlug: string): Promise<ReactionCounts> {
  "use cache";
  cacheCommunity(reactionsTag(bookSlug));
  return queryReactionCounts(anonClient(), bookSlug);
}

export async function getReactionCounts(
  bookSlug: string,
): Promise<ReactionCounts> {
  if (!isBookSlug(bookSlug)) {
    throw new RangeError(`Slug de libro inválido: ${bookSlug}`);
  }
  return cachedReactionCounts(bookSlug);
}
