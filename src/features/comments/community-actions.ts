"use server";

/**
 * Server Actions de la comunidad (spec 0003, paso 2). Cada una vuelve a leer la sesión,
 * valida la entrada, escribe con la sesión (RLS y triggers aplican las reglas), traduce
 * el error y refresca la caché del destino con `updateTag`. Nunca usan la clave secreta.
 */
import { updateTag } from "next/cache";

import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId, SessionReadError } from "@/lib/auth/session-user";
import { commentsTag } from "@/lib/data/cache-tags";
import {
  deleteComment,
  insertComment,
  insertCommentReport,
  readIsAuthor,
  setCommentLike,
  updateCommentBody,
  updateCommentPinned,
  type CommentChange,
  type DatabaseErrorInfo,
  type WriteResult,
} from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import { isUuid } from "@/lib/domain/identifiers";
import { formText } from "@/lib/form-data";
import {
  COMMENT_FIELDS,
  EDIT_FIELDS,
  parseCommentTarget,
  validateCommentBody,
  type CommunityActionResult,
  type EditCommentState,
  type PostCommentState,
} from "@/features/comments/comment-model";
import {
  COMMUNITY_MESSAGES,
  communityErrorMessage,
  type CommunityOperation,
} from "@/features/comments/community-errors";
import { normalizeSelection } from "@/features/reader/reader-model";

/** Registra el fallo sin datos personales ni el texto: solo la operación y el código. */
function logCommunityFailure(
  operation: string,
  error: DatabaseErrorInfo,
): void {
  console.error(`[comunidad] ${operation} falló`, { code: error.code });
}

function failureMessage(
  operation: string,
  error: DatabaseErrorInfo,
  kind: CommunityOperation,
): string {
  const message = communityErrorMessage(error, kind);
  if (message === COMMUNITY_MESSAGES.unknown) {
    logCommunityFailure(operation, error);
  }
  return message;
}

type Session =
  | { status: "member"; client: CatalogClient; userId: string }
  | { status: "anonymous" }
  | { status: "unavailable" };

/** Cliente con la sesión de quien escribe. Un fallo al verificarla se registra. */
async function readSession(operation: string): Promise<Session> {
  const client = await createActionClient();
  try {
    const userId = await readSessionUserId(client);
    return userId === null
      ? { status: "anonymous" }
      : { status: "member", client, userId };
  } catch (error) {
    if (!(error instanceof SessionReadError)) throw error;
    console.error(`[comunidad] ${operation}: no se pudo verificar la sesión`);
    return { status: "unavailable" };
  }
}

function sessionMessage(session: Exclude<Session, { status: "member" }>) {
  return session.status === "anonymous"
    ? COMMUNITY_MESSAGES.sessionEnded
    : COMMUNITY_MESSAGES.unknown;
}

/** Publica un comentario raíz, una respuesta o un comentario con cita. */
export async function postComment(
  _previous: PostCommentState,
  formData: FormData,
): Promise<PostCommentState> {
  const rawBody = formText(formData, COMMENT_FIELDS.body);
  const target = parseCommentTarget(formData);
  if (target === null) {
    return {
      status: "error",
      message: COMMUNITY_MESSAGES.unavailable,
      body: rawBody,
    };
  }

  const rawParentId = formText(formData, COMMENT_FIELDS.parentId);
  const rawCitation = formText(formData, COMMENT_FIELDS.citationText);
  const parentId = rawParentId === "" ? null : rawParentId;
  const citationText =
    rawCitation === "" ? null : normalizeSelection(rawCitation);
  // Una respuesta no cita, y solo se cita el texto de un capítulo.
  const citationAllowed = parentId === null && target.kind === "chapter";
  if (
    (parentId !== null && !isUuid(parentId)) ||
    (citationText !== null && !citationAllowed)
  ) {
    return {
      status: "error",
      message: COMMUNITY_MESSAGES.unavailable,
      body: rawBody,
    };
  }

  const body = validateCommentBody(rawBody);
  if (!body.ok) return { status: "error", message: body.error, body: rawBody };

  const session = await readSession("postComment");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session), body: rawBody };
  }

  const result = await insertComment(session.client, {
    target,
    parentId,
    body: body.body,
    citationText,
  });
  if (!result.ok) {
    return {
      status: "error",
      message: failureMessage("postComment", result.error, "write"),
      body: rawBody,
    };
  }

  updateTag(commentsTag(target));
  return { status: "posted", postedAt: Date.now() };
}

/** Marca (`liked = true`) o quita el Me gusta del usuario en un comentario. */
export async function toggleCommentLike(
  commentId: unknown,
  liked: unknown,
): Promise<CommunityActionResult> {
  if (
    typeof commentId !== "string" ||
    !isUuid(commentId) ||
    typeof liked !== "boolean"
  ) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }

  const session = await readSession("toggleCommentLike");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }

  const result = await setCommentLike(
    session.client,
    session.userId,
    commentId,
    liked,
  );
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage("toggleCommentLike", result.error, "write"),
    };
  }
  if (result.value !== null) updateTag(commentsTag(result.value));
  return { ok: true };
}

/** Aplica un cambio a un comentario ya validado y refresca la caché de su destino. */
async function applyCommentChange(
  operation: string,
  kind: CommunityOperation,
  change: () => Promise<WriteResult<CommentChange>>,
): Promise<CommunityActionResult> {
  const result = await change();
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage(operation, result.error, kind),
    };
  }
  if (result.value.kind === "missing") {
    return { ok: false, message: COMMUNITY_MESSAGES.goneOrNotAllowed };
  }
  if (result.value.target !== null) updateTag(commentsTag(result.value.target));
  return { ok: true };
}

/** Lee un id de comentario que llega del cliente; `null` si no es un UUID. */
function commentIdFrom(value: unknown): string | null {
  return typeof value === "string" && isUuid(value) ? value : null;
}

/** Cambia el texto de un comentario propio. */
export async function editComment(
  _previous: EditCommentState,
  formData: FormData,
): Promise<EditCommentState> {
  const commentId = commentIdFrom(formText(formData, EDIT_FIELDS.commentId));
  if (commentId === null) {
    return { status: "error", message: COMMUNITY_MESSAGES.unavailable };
  }
  const body = validateCommentBody(formText(formData, EDIT_FIELDS.body));
  if (!body.ok) return { status: "error", message: body.error };

  const session = await readSession("editComment");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session) };
  }
  const result = await applyCommentChange("editComment", "write", () =>
    updateCommentBody(session.client, commentId, body.body),
  );
  return result.ok
    ? { status: "saved", savedAt: Date.now() }
    : { status: "error", message: result.message };
}

/** Borra un comentario propio o, siendo autor, cualquiera (con sus respuestas). */
export async function removeComment(
  rawCommentId: unknown,
): Promise<CommunityActionResult> {
  const commentId = commentIdFrom(rawCommentId);
  if (commentId === null) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession("removeComment");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  return applyCommentChange("removeComment", "write", () =>
    deleteComment(session.client, commentId),
  );
}

/** Reporta un comentario ajeno; con 3 reportes distintos la base lo oculta. */
export async function reportComment(
  rawCommentId: unknown,
): Promise<CommunityActionResult> {
  const commentId = commentIdFrom(rawCommentId);
  if (commentId === null) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession("reportComment");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  return applyCommentChange("reportComment", "report", () =>
    insertCommentReport(session.client, commentId),
  );
}

/** Fija o desfija un comentario raíz. Solo el autor. */
export async function pinComment(
  rawCommentId: unknown,
  pinned: unknown,
): Promise<CommunityActionResult> {
  const commentId = commentIdFrom(rawCommentId);
  if (commentId === null || typeof pinned !== "boolean") {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession("pinComment");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  const isAuthor = await readIsAuthor(session.client, session.userId);
  if (!isAuthor.ok) {
    return {
      ok: false,
      message: failureMessage("pinComment", isAuthor.error, "write"),
    };
  }
  if (!isAuthor.value) {
    return { ok: false, message: COMMUNITY_MESSAGES.notAllowed };
  }
  return applyCommentChange("pinComment", "write", () =>
    updateCommentPinned(session.client, commentId, pinned),
  );
}
