import { formatOrdinal, pluralize } from "@/lib/domain/books";
import type { CitedFragment, Comment, Reader } from "@/lib/domain/types";

export const COMMENT_MAX_LENGTH = 1000;

export type CommentValidation =
  { ok: true; body: string } | { ok: false; error: string };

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

/** Lector que escribe desde este navegador mientras no exista inicio de sesión. */
export const CURRENT_READER: Reader = {
  id: "reader-current",
  displayName: "Tú",
  initials: "TÚ",
  isAuthor: false,
};

export function createLocalComment(
  id: string,
  body: string,
  author: Reader,
  createdAt: Date,
): Comment {
  return {
    id,
    author,
    body,
    createdAt: createdAt.toISOString(),
    citation: null,
    replies: [],
    pinned: false,
  };
}

export function citationSource(citation: CitedFragment): string {
  return `Libro ${formatOrdinal(citation.bookNumber)} · Cap. ${citation.chapterNumber}`;
}

export function threadToggleLabel(open: boolean, replyCount: number): string {
  if (open) return "Ocultar hilo";
  return `Ver hilo · ${pluralize(replyCount, "respuesta", "respuestas")}`;
}
