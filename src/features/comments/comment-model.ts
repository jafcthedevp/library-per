import { formatDateTime, formatOrdinal, pluralize } from "@/lib/domain/books";
import { isValidCommentTarget } from "@/lib/domain/identifiers";
import { COMMUNITY_LIST_LIMIT } from "@/lib/domain/limited-list";
import type { CitationSource, CommentTarget, Viewer } from "@/lib/domain/types";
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

export function repliesToggleLabel(open: boolean, replyCount: number): string {
  if (open) return "Ocultar respuestas";
  return `Ver ${pluralize(replyCount, "respuesta", "respuestas")}`;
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
export const EMPTY_THREAD_REPLIES_MESSAGE = "Todavía no hay respuestas.";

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
  threadId: "threadId",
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
  const threadId = formText(formData, TARGET_FIELDS.threadId);

  let target: CommentTarget;
  if (
    kind === "book" &&
    chapterNumber === "" &&
    quoteId === "" &&
    threadId === ""
  ) {
    target = { kind: "book", bookSlug };
  } else if (kind === "chapter" && quoteId === "" && threadId === "") {
    if (!/^[1-9]\d{0,3}$/u.test(chapterNumber)) return null;
    target = {
      kind: "chapter",
      bookSlug,
      chapterNumber: Number(chapterNumber),
    };
  } else if (
    kind === "quote" &&
    bookSlug === "" &&
    chapterNumber === "" &&
    threadId === ""
  ) {
    target = { kind: "quote", quoteId };
  } else if (kind === "thread" && chapterNumber === "" && quoteId === "") {
    target = { kind: "thread", bookSlug, threadId };
  } else {
    return null;
  }
  return isValidCommentTarget(target) ? target : null;
}

/** El contador de caracteres aparece cerca del límite, no antes. */
export const COMMENT_COUNTER_FROM = 900;

/** Caracteres como los cuenta la base (`char_length`): puntos de código. */
export function characterCount(text: string): number {
  return [...text].length;
}

/** Texto del contador, o `null` si aún no hace falta mostrarlo. */
export function commentCounterLabel(text: string): string | null {
  const count = characterCount(text);
  return count >= COMMENT_COUNTER_FROM
    ? `${count}/${COMMENT_MAX_LENGTH}`
    : null;
}

/** Campos de la caja de comentario (además del destino, `TARGET_FIELDS`). */
export const COMMENT_FIELDS = {
  body: "body",
  parentId: "parentId",
  citationText: "citationText",
} as const;

/** Estado de la caja tras enviar. `postedAt` cambia en cada envío correcto. */
export type PostCommentState =
  | { status: "idle" }
  | { status: "error"; message: string; body: string }
  | { status: "posted"; postedAt: number };

export const IDLE_POST: PostCommentState = { status: "idle" };

/** Resultado de una acción sin formulario (Me gusta, borrar, reportar, fijar). */
export type CommunityActionResult =
  { ok: true } | { ok: false; message: string };

/** Campos de la caja de edición. */
export const EDIT_FIELDS = { commentId: "commentId", body: "body" } as const;

/** Estado de la edición tras enviar. `savedAt` cambia en cada guardado correcto. */
export type EditCommentState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "saved"; savedAt: number };

export const IDLE_EDIT: EditCommentState = { status: "idle" };

/** Lo que puede hacer quien mira con un comentario (menú ⋯). */
export interface CommentPermissions {
  edit: boolean;
  remove: boolean;
  report: boolean;
  /** Solo comentarios raíz: el orden de fijados solo aplica a ellos. */
  pin: boolean;
}

/**
 * Permisos del menú ⋯ (spec 0003, paso 2): el dueño edita y borra; el autor borra
 * cualquiera y fija los comentarios raíz; los demás lectores reportan lo ajeno. La
 * base vuelve a comprobarlo todo: esto solo decide qué opciones se muestran.
 */
export function commentPermissions(
  viewer: Viewer,
  authorId: string,
  isRoot: boolean,
): CommentPermissions {
  if (viewer.kind === "anonymous") {
    return { edit: false, remove: false, report: false, pin: false };
  }
  const own = viewer.id === authorId;
  return {
    edit: own,
    remove: own || viewer.isAuthor,
    report: !own && !viewer.isAuthor,
    pin: viewer.isAuthor && isRoot,
  };
}

/**
 * Número de Me gusta que se muestra mientras el cambio está en camino. `count` viene
 * del servidor e incluye el Me gusta propio si `likedOnServer`.
 */
export function likeCountShown(
  count: number,
  likedOnServer: boolean,
  likedNow: boolean,
): number {
  return count - (likedOnServer ? 1 : 0) + (likedNow ? 1 : 0);
}

/** Pregunta antes de borrar: avisa si se van también las respuestas. */
export function deleteQuestion(isRoot: boolean, replyCount: number): string {
  if (!isRoot) return "¿Borrar esta respuesta?";
  return replyCount > 0
    ? "¿Borrar este comentario? También se borran sus respuestas."
    : "¿Borrar este comentario?";
}

export const REPORT_QUESTION =
  "¿Reportar este comentario? Se ocultará si varias personas lo reportan.";
export const REPORT_THANKS = "Gracias. Lo revisaremos.";

/** Máximo del tema de un hilo (el mensaje usa el de un comentario). */
export const THREAD_TOPIC_MAX_LENGTH = 120;

export type ThreadTopicValidation =
  { ok: true; topic: string } | { ok: false; error: string };

/** Regla del tema: 1–120 caracteres contados como la base (puntos de código). */
export function validateThreadTopic(raw: string): ThreadTopicValidation {
  const topic = raw.trim();
  const length = characterCount(topic);
  if (length === 0) return { ok: false, error: "Escribe el tema del hilo." };
  if (length > THREAD_TOPIC_MAX_LENGTH) {
    return {
      ok: false,
      error: `El tema admite ${THREAD_TOPIC_MAX_LENGTH} caracteres (tienes ${length}).`,
    };
  }
  return { ok: true, topic };
}

/** Campos del formulario para abrir un hilo y para editarlo. */
export const THREAD_FIELDS = {
  bookSlug: "bookSlug",
  threadId: "threadId",
  topic: "topic",
  body: "body",
} as const;

/**
 * Estado del formulario de hilo nuevo. Si va bien, la acción lleva a la página del hilo
 * (no vuelve); si falla, se conserva lo escrito.
 */
export type OpenThreadState =
  | { status: "idle" }
  | { status: "error"; message: string; topic: string; body: string };

export const IDLE_OPEN_THREAD: OpenThreadState = { status: "idle" };

/**
 * Permisos del menú ⋯ de un hilo: los de una respuesta (el dueño edita y borra, el autor
 * borra, los demás reportan); los hilos no se fijan.
 */
export function threadPermissions(
  viewer: Viewer,
  openedById: string,
): CommentPermissions {
  return commentPermissions(viewer, openedById, false);
}

export const DELETE_THREAD_QUESTION =
  "¿Borrar este hilo? También se borran sus respuestas.";
export const REPORT_THREAD_QUESTION =
  "¿Reportar este hilo? Se ocultará si varias personas lo reportan.";
