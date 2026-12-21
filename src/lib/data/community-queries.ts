/**
 * Consultas de la comunidad a Supabase (spec 0002, "Comunidad (paso 3)"): comentarios,
 * hilos y recuento de reacciones. Igual que `catalog-queries.ts`: una petición por
 * función, solo las columnas que se usan, filtro y orden en la base, sin caché.
 * RLS ya oculta a los lectores los comentarios e hilos ocultos.
 */
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import {
  READER_COLUMNS,
  toComment,
  toReactionCounts,
  toThread,
  toThreadDetail,
  type RootCommentRow,
} from "@/lib/data/community-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import { COMMUNITY_LIST_LIMIT, takeLimited } from "@/lib/domain/limited-list";
import type {
  Comment,
  CommentTarget,
  LimitedList,
  ReactionCounts,
  Thread,
  ThreadDetail,
} from "@/lib/domain/types";

/** Lo que se muestra de un comentario, sin sus respuestas. */
const COMMENT_FIELDS =
  `id, body, created_at, edited_at, pinned, citation_text, author:profiles!comments_author_id_fkey(${READER_COLUMNS}), citation_chapter:chapters!comments_citation_chapter_id_fkey(number, book:books!chapters_book_id_fkey(position)), likes:comment_likes(count)` as const;

/** Un comentario raíz con sus respuestas (comentarios cuyo `parent_id` es este). */
const ROOT_COMMENT =
  `${COMMENT_FIELDS}, replies:comments!parent_id(${COMMENT_FIELDS})` as const;

const ROOT_COMMENT_OF_BOOK =
  `${ROOT_COMMENT}, target_book:books!comments_book_id_fkey!inner(slug)` as const;
const ROOT_COMMENT_OF_CHAPTER =
  `${ROOT_COMMENT}, target_chapter:chapters!comments_chapter_id_fkey!inner(number, book:books!chapters_book_id_fkey!inner(slug))` as const;

const THREAD_SUMMARY =
  `id, topic, opened_by:profiles!threads_opened_by_fkey(${READER_COLUMNS}), replies:comments(count), book:books!threads_book_id_fkey!inner(slug)` as const;

const THREAD_DETAIL =
  `id, topic, body, created_at, edited_at, opened_by:profiles!threads_opened_by_fkey(${READER_COLUMNS}), replies:comments(count), book:books!threads_book_id_fkey!inner(slug)` as const;

/** Se pide una fila de más para saber si hay más de las que se muestran. */
const ROWS_TO_FETCH = COMMUNITY_LIST_LIMIT + 1;

function toCommentList(rows: readonly RootCommentRow[]): LimitedList<Comment> {
  const comments = rows.map((row, index) =>
    toComment(row, `comments[${index}]`),
  );
  return takeLimited(comments, COMMUNITY_LIST_LIMIT);
}

/**
 * Comentarios raíz de un destino con su autor, su cita, sus Me gusta y sus
 * respuestas. Fijados primero y luego del más nuevo al más antiguo; las respuestas,
 * de la más antigua a la más nueva.
 */
export async function queryComments(
  client: CatalogClient,
  target: CommentTarget,
): Promise<LimitedList<Comment>> {
  switch (target.kind) {
    case "book": {
      const { data, error } = await client
        .from("comments")
        .select(ROOT_COMMENT_OF_BOOK)
        .eq("target_book.slug", target.bookSlug)
        .is("parent_id", null)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .order("created_at", { referencedTable: "replies" })
        .limit(ROWS_TO_FETCH);
      if (error) throw new CatalogQueryError("queryComments(book)", error);
      return toCommentList(data);
    }
    case "chapter": {
      const { data, error } = await client
        .from("comments")
        .select(ROOT_COMMENT_OF_CHAPTER)
        .eq("target_chapter.number", target.chapterNumber)
        .eq("target_chapter.book.slug", target.bookSlug)
        .is("parent_id", null)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .order("created_at", { referencedTable: "replies" })
        .limit(ROWS_TO_FETCH);
      if (error) throw new CatalogQueryError("queryComments(chapter)", error);
      return toCommentList(data);
    }
    case "quote": {
      const { data, error } = await client
        .from("comments")
        .select(ROOT_COMMENT)
        .eq("quote_id", target.quoteId)
        .is("parent_id", null)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .order("created_at", { referencedTable: "replies" })
        .limit(ROWS_TO_FETCH);
      if (error) throw new CatalogQueryError("queryComments(quote)", error);
      return toCommentList(data);
    }
    case "thread": {
      // La página ya comprobó con `queryThread` que el hilo es de ese libro.
      const { data, error } = await client
        .from("comments")
        .select(ROOT_COMMENT)
        .eq("thread_id", target.threadId)
        .is("parent_id", null)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .order("created_at", { referencedTable: "replies" })
        .limit(ROWS_TO_FETCH);
      if (error) throw new CatalogQueryError("queryComments(thread)", error);
      return toCommentList(data);
    }
  }
}

/** Hilos de un libro con quien lo abrió y su número de respuestas, del más nuevo. */
export async function queryThreads(
  client: CatalogClient,
  bookSlug: string,
): Promise<LimitedList<Thread>> {
  const { data, error } = await client
    .from("threads")
    .select(THREAD_SUMMARY)
    .eq("book.slug", bookSlug)
    .order("created_at", { ascending: false })
    .limit(ROWS_TO_FETCH);
  if (error) throw new CatalogQueryError("queryThreads", error);
  const threads = data.map((row, index) => toThread(row, `threads[${index}]`));
  return takeLimited(threads, COMMUNITY_LIST_LIMIT);
}

/**
 * Un hilo del libro con su mensaje, quién lo abrió y sus fechas; `null` si no existe,
 * es de otro libro o está oculto.
 */
export async function queryThread(
  client: CatalogClient,
  bookSlug: string,
  threadId: string,
): Promise<ThreadDetail | null> {
  const { data, error } = await client
    .from("threads")
    .select(THREAD_DETAIL)
    .eq("id", threadId)
    .eq("book.slug", bookSlug)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryThread", error);
  return data === null ? null : toThreadDetail(data);
}

/** Recuento de reacciones de un libro, calculado en la base. */
export async function queryReactionCounts(
  client: CatalogClient,
  bookSlug: string,
): Promise<ReactionCounts> {
  const { data, error } = await client.rpc("reaction_counts", {
    book_slug: bookSlug,
  });
  if (error) throw new CatalogQueryError("queryReactionCounts", error);
  return toReactionCounts(data);
}
