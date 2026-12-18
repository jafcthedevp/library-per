import { formatDateTime, formatOrdinal, pluralize } from "@/lib/domain/books";
import { COMMUNITY_LIST_LIMIT } from "@/lib/domain/limited-list";
import type { CitationSource } from "@/lib/domain/types";

export const COMMENT_MAX_LENGTH = 1000;

export type CommentValidation =
  { ok: true; body: string } | { ok: false; error: string };

/**
 * Regla de longitud de un comentario. La aplicará la Server Action de 0003 antes de
 * escribir (la base la repite con un `check`).
 */
export function validateCommentBody(raw: string): CommentValidation {
  const body = raw.trim();
  if (body.length === 0) {
    return { ok: false, error: "Escribe algo antes de enviar." };
  }
  if (body.length > COMMENT_MAX_LENGTH) {
    return {
      ok: false,
      error: `Máximo ${COMMENT_MAX_LENGTH} caracteres (tienes ${body.length}).`,
    };
  }
  return { ok: true, body };
}

export function citationSource(source: CitationSource): string {
  return `Libro ${formatOrdinal(source.bookNumber)} · Cap. ${source.chapterNumber}`;
}

export function threadToggleLabel(open: boolean, replyCount: number): string {
  if (open) return "Ocultar hilo";
  return `Ver hilo · ${pluralize(replyCount, "respuesta", "respuestas")}`;
}

/** Texto del botón Me gusta: el número solo aparece si hay al menos uno. */
export function likeLabel(count: number): string {
  return count > 0 ? `Me gusta · ${count}` : "Me gusta";
}

/** Texto del `title` de la marca "editado". */
export function editedTitle(editedAt: string): string {
  return `Editado el ${formatDateTime(editedAt)}`;
}

export const EMPTY_COMMENTS_MESSAGE = "Todavía no hay comentarios.";
export const EMPTY_THREADS_MESSAGE = "Todavía no hay hilos.";

/** Aviso cuando la lista se cortó en el límite. */
export function truncatedListNote(list: "comments" | "threads"): string {
  return list === "comments"
    ? `Se muestran ${COMMUNITY_LIST_LIMIT} comentarios: los fijados y los más recientes.`
    : `Se muestran los ${COMMUNITY_LIST_LIMIT} hilos más recientes.`;
}

/** `title` de lo que llega con el inicio de sesión (spec 0003). */
export const COMING_SOON = "Disponible pronto";
