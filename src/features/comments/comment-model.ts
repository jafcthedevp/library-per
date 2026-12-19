import { formatDateTime, formatOrdinal, pluralize } from "@/lib/domain/books";
import { isValidCommentTarget } from "@/lib/domain/identifiers";
import { COMMUNITY_LIST_LIMIT } from "@/lib/domain/limited-list";
import type { CitationSource, CommentTarget } from "@/lib/domain/types";
import { formText } from "@/lib/form-data";

export const COMMENT_MAX_LENGTH = 1000;

export type CommentValidation =
  { ok: true; body: string } | { ok: false; error: string };

/**
 * Regla de longitud de un comentario. La aplica la Server Action antes de escribir y
 * la base la repite con un `check`. Cuenta puntos de código, como `char_length` de
 * Postgres: un emoji es un carácter, aunque en JavaScript ocupe dos unidades.
 */
export function validateCommentBody(raw: string): CommentValidation {
  const body = raw.trim();
  const length = [...body].length;
  if (length === 0) {
    return { ok: false, error: "Escribe algo antes de enviar." };
  }
  if (length > COMMENT_MAX_LENGTH) {
    return {
      ok: false,
      error: `Máximo ${COMMENT_MAX_LENGTH} caracteres (tienes ${length}).`,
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

/** Campos con los que un formulario indica sobre qué se comenta. */
export const TARGET_FIELDS = {
  kind: "targetKind",
  bookSlug: "bookSlug",
  chapterNumber: "chapterNumber",
  quoteId: "quoteId",
} as const;

/**
 * Lee el destino de un comentario desde el formulario. Devuelve `null` si falta un
 * campo, sobra uno de otro destino o un identificador está mal formado: la Server
 * Action no adivina a qué se refería.
 */
export function parseCommentTarget(formData: FormData): CommentTarget | null {
  const kind = formText(formData, TARGET_FIELDS.kind);
  const bookSlug = formText(formData, TARGET_FIELDS.bookSlug);
  const chapterNumber = formText(formData, TARGET_FIELDS.chapterNumber);
  const quoteId = formText(formData, TARGET_FIELDS.quoteId);

  let target: CommentTarget;
  if (kind === "book" && chapterNumber === "" && quoteId === "") {
    target = { kind: "book", bookSlug };
  } else if (kind === "chapter" && quoteId === "") {
    if (!/^[1-9]\d{0,3}$/u.test(chapterNumber)) return null;
    target = {
      kind: "chapter",
      bookSlug,
      chapterNumber: Number(chapterNumber),
    };
  } else if (kind === "quote" && bookSlug === "" && chapterNumber === "") {
    target = { kind: "quote", quoteId };
  } else {
    return null;
  }
  return isValidCommentTarget(target) ? target : null;
}
