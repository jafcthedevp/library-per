/**
 * Escrituras de la comunidad (spec 0003, paso 2). Reciben el cliente CON la sesión de
 * quien escribe: RLS, los permisos por columna y los triggers de la base aplican las
 * reglas (destino visible, un nivel de respuestas, límites, nombre elegido). Nunca usan
 * la clave secreta. No lanzan por errores de la base: los devuelven para que la Server
 * Action los traduzca.
 */
import { CatalogRowError } from "@/lib/data/catalog-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import type { CommentTarget } from "@/lib/domain/types";

/** Lo que importa de un error de PostgREST (`PostgrestError`). */
export interface DatabaseErrorInfo {
  code: string;
  message: string;
}

export type WriteResult<T> =
  { ok: true; value: T } | { ok: false; error: DatabaseErrorInfo };

/**
 * El destino no existe o el usuario no puede verlo. Es el mismo error que lanza el
 * trigger `comments_before_insert` en ese caso: aquí se detecta antes, al buscar su id.
 */
export const TARGET_UNAVAILABLE: DatabaseErrorInfo = {
  code: "P0001",
  message: "jf_target_unavailable",
};

const UNIQUE_VIOLATION = "23505";

export interface NewComment {
  target: CommentTarget;
  /** Comentario raíz al que responde; `null` si es un comentario raíz. */
  parentId: string | null;
  body: string;
  /** Frase citada del capítulo; solo en comentarios raíz de un capítulo. */
  citationText: string | null;
}

type TargetColumn =
  { book_id: string } | { chapter_id: string } | { quote_id: string };

/** Busca el id del destino visible (RLS oculta los borradores a los lectores). */
async function resolveTarget(
  client: CatalogClient,
  target: CommentTarget,
): Promise<WriteResult<TargetColumn | null>> {
  switch (target.kind) {
    case "book": {
      const { data, error } = await client
        .from("books")
        .select("id")
        .eq("slug", target.bookSlug)
        .maybeSingle();
      if (error) return { ok: false, error };
      return { ok: true, value: data ? { book_id: data.id } : null };
    }
    case "chapter": {
      const { data, error } = await client
        .from("chapters")
        .select("id, book:books!chapters_book_id_fkey!inner(slug)")
        .eq("number", target.chapterNumber)
        .eq("book.slug", target.bookSlug)
        .maybeSingle();
      if (error) return { ok: false, error };
      return { ok: true, value: data ? { chapter_id: data.id } : null };
    }
    case "quote":
      // El trigger comprueba que el Quote existe y es visible: no hace falta buscarlo.
      return { ok: true, value: { quote_id: target.quoteId } };
  }
}

/** Publica un comentario o una respuesta a nombre de quien tiene la sesión. */
export async function insertComment(
  client: CatalogClient,
  input: NewComment,
): Promise<WriteResult<null>> {
  const resolved = await resolveTarget(client, input.target);
  if (!resolved.ok) return resolved;
  const column = resolved.value;
  if (column === null) return { ok: false, error: TARGET_UNAVAILABLE };

  const citation =
    input.citationText !== null && "chapter_id" in column
      ? {
          citation_text: input.citationText,
          citation_chapter_id: column.chapter_id,
        }
      : {};

  const { error } = await client.from("comments").insert({
    ...column,
    ...citation,
    parent_id: input.parentId,
    body: input.body,
  });
  if (error) return { ok: false, error };
  return { ok: true, value: null };
}

/** Destino del comentario marcado, para saber qué etiqueta de caché invalidar. */
const LIKED_COMMENT =
  "comment:comments!inner(quote_id, thread_id, book:books!comments_book_id_fkey(slug), chapter:chapters!comments_chapter_id_fkey(number, book:books!chapters_book_id_fkey(slug)))";

export interface LikedCommentRow {
  comment: {
    quote_id: string | null;
    thread_id: string | null;
    book: { slug: string } | null;
    chapter: { number: number; book: { slug: string } | null } | null;
  } | null;
}

/**
 * Destino de un comentario a partir de su fila. Los comentarios de un hilo devuelven
 * `null`: sus respuestas aún no se leen en ninguna página (llegan con la página del
 * hilo, bloque 5), así que no hay caché que invalidar.
 */
export function commentTargetFromRow(
  row: LikedCommentRow,
  path = "comment_like",
): CommentTarget | null {
  const comment = row.comment;
  if (comment === null) {
    throw new CatalogRowError(`${path}.comment`, "falta el comentario");
  }
  if (comment.book !== null) {
    return { kind: "book", bookSlug: comment.book.slug };
  }
  if (comment.chapter !== null) {
    const book = comment.chapter.book;
    if (book === null) {
      throw new CatalogRowError(
        `${path}.comment.chapter.book`,
        "falta el libro",
      );
    }
    return {
      kind: "chapter",
      bookSlug: book.slug,
      chapterNumber: comment.chapter.number,
    };
  }
  if (comment.quote_id !== null) {
    return { kind: "quote", quoteId: comment.quote_id };
  }
  if (comment.thread_id !== null) return null;
  throw new CatalogRowError(
    `${path}.comment`,
    "el comentario no tiene destino",
  );
}

/**
 * Marca o quita el Me gusta del usuario en un comentario. Devuelve el destino del
 * comentario si algo cambió, o `null` si ya estaba así (otro clic llegó antes) o si
 * es un comentario de hilo.
 */
export async function setCommentLike(
  client: CatalogClient,
  userId: string,
  commentId: string,
  liked: boolean,
): Promise<WriteResult<CommentTarget | null>> {
  if (liked) {
    const { data, error } = await client
      .from("comment_likes")
      .insert({ comment_id: commentId })
      .select(LIKED_COMMENT)
      .single();
    if (error) {
      if (error.code === UNIQUE_VIOLATION) return { ok: true, value: null };
      return { ok: false, error };
    }
    return { ok: true, value: commentTargetFromRow(data) };
  }

  const { data, error } = await client
    .from("comment_likes")
    .delete()
    .eq("user_id", userId)
    .eq("comment_id", commentId)
    .select(LIKED_COMMENT);
  if (error) return { ok: false, error };
  const [removed] = data;
  return {
    ok: true,
    value: removed === undefined ? null : commentTargetFromRow(removed),
  };
}
