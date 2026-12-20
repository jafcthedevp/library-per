/**
 * Escrituras de la comunidad (spec 0003, paso 2). Reciben el cliente CON la sesión de
 * quien escribe: RLS, los permisos por columna y los triggers de la base aplican las
 * reglas (destino visible, un nivel de respuestas, límites, nombre elegido). Nunca usan
 * la clave secreta. No lanzan por errores de la base: los devuelven para que la Server
 * Action los traduzca.
 */
import { CatalogRowError, required } from "@/lib/data/catalog-mappers";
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

export const UNIQUE_VIOLATION = "23505";

export interface NewComment {
  target: CommentTarget;
  /** Comentario raíz al que responde; `null` si es un comentario raíz. */
  parentId: string | null;
  body: string;
  /** Frase citada del capítulo; solo en comentarios raíz de un capítulo. */
  citationText: string | null;
}

type TargetColumn =
  | { book_id: string }
  | { chapter_id: string }
  | { quote_id: string }
  | { thread_id: string };

/** Id del libro con ese slug, o `null` si no existe. */
export async function resolveBookId(
  client: CatalogClient,
  bookSlug: string,
): Promise<WriteResult<string | null>> {
  const { data, error } = await client
    .from("books")
    .select("id")
    .eq("slug", bookSlug)
    .maybeSingle();
  if (error) return { ok: false, error };
  return { ok: true, value: data?.id ?? null };
}

/** Id del capítulo visible (RLS oculta los borradores a los lectores), o `null`. */
export async function resolveChapterId(
  client: CatalogClient,
  bookSlug: string,
  chapterNumber: number,
): Promise<WriteResult<string | null>> {
  const { data, error } = await client
    .from("chapters")
    .select("id, book:books!chapters_book_id_fkey!inner(slug)")
    .eq("number", chapterNumber)
    .eq("book.slug", bookSlug)
    .maybeSingle();
  if (error) return { ok: false, error };
  return { ok: true, value: data?.id ?? null };
}

/**
 * Id del hilo visible si pertenece a ese libro, o `null`. Comprobar el libro hace que
 * el slug que llega del formulario (con el que se refresca la lista de hilos) sea el
 * de la fila.
 */
export async function resolveThreadId(
  client: CatalogClient,
  bookSlug: string,
  threadId: string,
): Promise<WriteResult<string | null>> {
  const { data, error } = await client
    .from("threads")
    .select("id, book:books!threads_book_id_fkey!inner(slug)")
    .eq("id", threadId)
    .eq("book.slug", bookSlug)
    .maybeSingle();
  if (error) return { ok: false, error };
  return { ok: true, value: data?.id ?? null };
}

/** Busca el id del destino visible. */
async function resolveTarget(
  client: CatalogClient,
  target: CommentTarget,
): Promise<WriteResult<TargetColumn | null>> {
  switch (target.kind) {
    case "book": {
      const found = await resolveBookId(client, target.bookSlug);
      if (!found.ok) return found;
      return {
        ok: true,
        value: found.value === null ? null : { book_id: found.value },
      };
    }
    case "chapter": {
      const found = await resolveChapterId(
        client,
        target.bookSlug,
        target.chapterNumber,
      );
      if (!found.ok) return found;
      return {
        ok: true,
        value: found.value === null ? null : { chapter_id: found.value },
      };
    }
    case "quote":
      // El trigger comprueba que el Quote existe y es visible: no hace falta buscarlo.
      return { ok: true, value: { quote_id: target.quoteId } };
    case "thread": {
      const found = await resolveThreadId(
        client,
        target.bookSlug,
        target.threadId,
      );
      if (!found.ok) return found;
      return {
        ok: true,
        value: found.value === null ? null : { thread_id: found.value },
      };
    }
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

/** Columnas que dicen a qué destino pertenece un comentario (para invalidar su caché). */
const COMMENT_TARGET =
  "quote_id, thread_id, book:books!comments_book_id_fkey(slug), chapter:chapters!comments_chapter_id_fkey(number, book:books!chapters_book_id_fkey(slug)), thread:threads!comments_thread_id_fkey(book:books!threads_book_id_fkey(slug))";

/** El comentario de un Me gusta, con su destino. */
const LIKED_COMMENT = `comment:comments!inner(${COMMENT_TARGET})` as const;

export interface CommentTargetRow {
  quote_id: string | null;
  thread_id: string | null;
  book: { slug: string } | null;
  chapter: { number: number; book: { slug: string } | null } | null;
  /** El hilo con su libro; `null` si no es un comentario de hilo o RLS lo oculta. */
  thread: { book: { slug: string } | null } | null;
}

export interface LikedCommentRow {
  comment: CommentTargetRow | null;
}

/**
 * Destino de un comentario a partir de su fila. Un comentario de un hilo oculto
 * devuelve `null`: los lectores no ven ese hilo, así que no hay caché pública que
 * invalidar.
 */
export function commentTargetFromRow(
  row: CommentTargetRow,
  path = "comment",
): CommentTarget | null {
  if (row.book !== null) {
    return { kind: "book", bookSlug: row.book.slug };
  }
  if (row.chapter !== null) {
    const book = row.chapter.book;
    if (book === null) {
      throw new CatalogRowError(`${path}.chapter.book`, "falta el libro");
    }
    return {
      kind: "chapter",
      bookSlug: book.slug,
      chapterNumber: row.chapter.number,
    };
  }
  if (row.quote_id !== null) {
    return { kind: "quote", quoteId: row.quote_id };
  }
  if (row.thread_id !== null) {
    if (row.thread === null) return null;
    return {
      kind: "thread",
      bookSlug: required(row.thread.book, `${path}.thread.book`).slug,
      threadId: row.thread_id,
    };
  }
  throw new CatalogRowError(path, "el comentario no tiene destino");
}

function likedCommentTarget(row: LikedCommentRow): CommentTarget | null {
  return commentTargetFromRow(
    required(row.comment, "comment_like.comment"),
    "comment_like.comment",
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
    return { ok: true, value: likedCommentTarget(data) };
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
    value: removed === undefined ? null : likedCommentTarget(removed),
  };
}

/**
 * Resultado de cambiar un comentario: `missing` si no afectó a ninguna fila (RLS lo
 * negó o ya no existe); si cambió, el destino cuya caché hay que invalidar (`null` en
 * un hilo, ver `commentTargetFromRow`).
 */
export type CommentChange =
  { kind: "missing" } | { kind: "changed"; target: CommentTarget | null };

function toCommentChange(rows: readonly CommentTargetRow[]): CommentChange {
  const [row] = rows;
  return row === undefined
    ? { kind: "missing" }
    : { kind: "changed", target: commentTargetFromRow(row) };
}

/** Cambia el texto de un comentario propio (el trigger marca `edited_at`). */
export async function updateCommentBody(
  client: CatalogClient,
  commentId: string,
  body: string,
): Promise<WriteResult<CommentChange>> {
  const { data, error } = await client
    .from("comments")
    .update({ body })
    .eq("id", commentId)
    .select(COMMENT_TARGET);
  if (error) return { ok: false, error };
  return { ok: true, value: toCommentChange(data) };
}

/** Borra un comentario (el dueño o el autor) y, en cascada, sus respuestas. */
export async function deleteComment(
  client: CatalogClient,
  commentId: string,
): Promise<WriteResult<CommentChange>> {
  const { data, error } = await client
    .from("comments")
    .delete()
    .eq("id", commentId)
    .select(COMMENT_TARGET);
  if (error) return { ok: false, error };
  return { ok: true, value: toCommentChange(data) };
}

/** Fija o desfija un comentario (solo el autor: lo exige el trigger). */
export async function updateCommentPinned(
  client: CatalogClient,
  commentId: string,
  pinned: boolean,
): Promise<WriteResult<CommentChange>> {
  const { data, error } = await client
    .from("comments")
    .update({ pinned })
    .eq("id", commentId)
    .select(COMMENT_TARGET);
  if (error) return { ok: false, error };
  return { ok: true, value: toCommentChange(data) };
}

/**
 * Vuelve a mostrar un comentario oculto (solo el autor: lo exige el trigger). La cola de
 * moderación (spec 0009) borra antes sus reportes.
 */
export async function unhideComment(
  client: CatalogClient,
  commentId: string,
): Promise<WriteResult<CommentChange>> {
  const { data, error } = await client
    .from("comments")
    .update({ hidden_at: null })
    .eq("id", commentId)
    .not("hidden_at", "is", null)
    .select(COMMENT_TARGET);
  if (error) return { ok: false, error };
  return { ok: true, value: toCommentChange(data) };
}

/**
 * Reporta un comentario a nombre del usuario. Los lectores no pueden leer reportes,
 * así que el destino (para invalidar la caché si el reporte lo oculta) se lee antes.
 */
export async function insertCommentReport(
  client: CatalogClient,
  commentId: string,
): Promise<WriteResult<CommentChange>> {
  const { data, error } = await client
    .from("comments")
    .select(COMMENT_TARGET)
    .eq("id", commentId)
    .maybeSingle();
  if (error) return { ok: false, error };
  if (data === null) return { ok: true, value: { kind: "missing" } };

  const { error: reportError } = await client
    .from("reports")
    .insert({ comment_id: commentId });
  if (reportError) return { ok: false, error: reportError };
  return {
    ok: true,
    value: { kind: "changed", target: commentTargetFromRow(data) },
  };
}

/**
 * ¿El usuario tiene rol de autor? Las acciones solo del autor (fijar) lo comprueban
 * antes de escribir; la base lo vuelve a exigir (`jf_author_only`).
 */
export async function readIsAuthor(
  client: CatalogClient,
  userId: string,
): Promise<WriteResult<boolean>> {
  const { data, error } = await client
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) return { ok: false, error };
  return { ok: true, value: data?.role === "author" };
}
