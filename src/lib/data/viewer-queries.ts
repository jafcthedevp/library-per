/**
 * Lo propio de cada persona en la comunidad (spec 0003, paso 2): su reacción y sus Me
 * gusta. Reciben el cliente con la sesión y el id del usuario; sin caché (lo propio no
 * entra en la caché compartida). Una petición cada una, filtrada por `user_id` (clave
 * primaria o índice único) y por el destino, igual que `queryComments`.
 */
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import type { CatalogClient } from "@/lib/data/supabase";
import type {
  CommentTarget,
  ReactionKind,
  ReactionTarget,
} from "@/lib/domain/types";

/** La reacción del usuario al libro o al capítulo, o `null` si no reaccionó. */
export async function queryOwnReaction(
  client: CatalogClient,
  userId: string,
  target: ReactionTarget,
): Promise<ReactionKind | null> {
  switch (target.kind) {
    case "book": {
      const { data, error } = await client
        .from("reactions")
        .select("kind, book:books!reactions_book_id_fkey!inner(slug)")
        .eq("user_id", userId)
        .eq("book.slug", target.bookSlug)
        .maybeSingle();
      if (error) throw new CatalogQueryError("queryOwnReaction(book)", error);
      return data?.kind ?? null;
    }
    case "chapter": {
      const { data, error } = await client
        .from("reactions")
        .select(
          "kind, chapter:chapters!reactions_chapter_id_fkey!inner(number, book:books!chapters_book_id_fkey!inner(slug))",
        )
        .eq("user_id", userId)
        .eq("chapter.number", target.chapterNumber)
        .eq("chapter.book.slug", target.bookSlug)
        .maybeSingle();
      if (error)
        throw new CatalogQueryError("queryOwnReaction(chapter)", error);
      return data?.kind ?? null;
    }
  }
}

/**
 * Ids de los comentarios del destino (raíces y respuestas) a los que el usuario dio Me
 * gusta. RLS deja fuera los ocultos.
 */
export async function queryOwnCommentLikes(
  client: CatalogClient,
  userId: string,
  target: CommentTarget,
): Promise<readonly string[]> {
  switch (target.kind) {
    case "book": {
      const { data, error } = await client
        .from("comment_likes")
        .select(
          "comment_id, comment:comments!inner(book:books!comments_book_id_fkey!inner(slug))",
        )
        .eq("user_id", userId)
        .eq("comment.book.slug", target.bookSlug);
      if (error) {
        throw new CatalogQueryError("queryOwnCommentLikes(book)", error);
      }
      return data.map((row) => row.comment_id);
    }
    case "chapter": {
      const { data, error } = await client
        .from("comment_likes")
        .select(
          "comment_id, comment:comments!inner(chapter:chapters!comments_chapter_id_fkey!inner(number, book:books!chapters_book_id_fkey!inner(slug)))",
        )
        .eq("user_id", userId)
        .eq("comment.chapter.number", target.chapterNumber)
        .eq("comment.chapter.book.slug", target.bookSlug);
      if (error) {
        throw new CatalogQueryError("queryOwnCommentLikes(chapter)", error);
      }
      return data.map((row) => row.comment_id);
    }
    case "quote": {
      const { data, error } = await client
        .from("comment_likes")
        .select("comment_id, comment:comments!inner(quote_id)")
        .eq("user_id", userId)
        .eq("comment.quote_id", target.quoteId);
      if (error) {
        throw new CatalogQueryError("queryOwnCommentLikes(quote)", error);
      }
      return data.map((row) => row.comment_id);
    }
    case "thread": {
      const { data, error } = await client
        .from("comment_likes")
        .select("comment_id, comment:comments!inner(thread_id)")
        .eq("user_id", userId)
        .eq("comment.thread_id", target.threadId);
      if (error) {
        throw new CatalogQueryError("queryOwnCommentLikes(thread)", error);
      }
      return data.map((row) => row.comment_id);
    }
  }
}

/** Ids de los Quotes del feed a los que el usuario dio Me gusta. */
export async function queryOwnFeedLikes(
  client: CatalogClient,
  userId: string,
): Promise<readonly string[]> {
  const { data, error } = await client
    .from("quote_likes")
    .select("quote_id, quote:quotes!inner(feed_position)")
    .eq("user_id", userId)
    .not("quote.feed_position", "is", null);
  if (error) throw new CatalogQueryError("queryOwnFeedLikes", error);
  return data.map((row) => row.quote_id);
}

/** De los Quotes de una página, a cuáles dio Me gusta. Sin Quotes no hay petición. */
export async function queryOwnQuoteLikes(
  client: CatalogClient,
  userId: string,
  quoteIds: readonly string[],
): Promise<readonly string[]> {
  if (quoteIds.length === 0) return [];
  const { data, error } = await client
    .from("quote_likes")
    .select("quote_id")
    .eq("user_id", userId)
    .in("quote_id", quoteIds);
  if (error) throw new CatalogQueryError("queryOwnQuoteLikes", error);
  return data.map((row) => row.quote_id);
}
