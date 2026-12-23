"use server";

/**
 * Server Actions de los hilos (spec 0003, paso 2, bloque 5): abrir, editar, borrar y
 * reportar. Como las de comentarios: vuelven a leer la sesión, validan la entrada,
 * escriben con la sesión y traducen el error. Abrir lleva a la página del hilo nuevo;
 * borrar, a la ficha del libro (la página del hilo deja de existir).
 */
import { updateTag } from "next/cache";
import { redirect, RedirectType } from "next/navigation";

import { commentsTag, threadsTag } from "@/lib/data/cache-tags";
import type { WriteResult } from "@/lib/data/community-writes";
import {
  deleteThread,
  insertThread,
  insertThreadReport,
  updateThread,
  type ThreadChange,
} from "@/lib/data/thread-writes";
import { isBookSlug, isUuid } from "@/lib/domain/identifiers";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import {
  failureMessage,
  readSession,
  sessionMessage,
} from "@/features/comments/action-session";
import {
  THREAD_FIELDS,
  validateCommentBody,
  validateThreadTopic,
  type CommunityActionResult,
  type EditCommentState,
  type OpenThreadState,
} from "@/features/comments/comment-model";
import {
  COMMUNITY_MESSAGES,
  type CommunityOperation,
} from "@/features/comments/community-errors";
import { actionPath } from "@/lib/i18n/action-language";

/** Abre un hilo en el libro y lleva a su página. */
export async function openThread(
  _previous: OpenThreadState,
  formData: FormData,
): Promise<OpenThreadState> {
  const rawTopic = formText(formData, THREAD_FIELDS.topic);
  const rawBody = formText(formData, THREAD_FIELDS.body);
  const bookSlug = formText(formData, THREAD_FIELDS.bookSlug);
  const failed = (message: string): OpenThreadState => ({
    status: "error",
    message,
    topic: rawTopic,
    body: rawBody,
  });

  if (!isBookSlug(bookSlug)) return failed(COMMUNITY_MESSAGES.unavailable);
  const topic = validateThreadTopic(rawTopic);
  if (!topic.ok) return failed(topic.error);
  const body = validateCommentBody(rawBody);
  if (!body.ok) return failed(body.error);

  const session = await readSession("openThread");
  if (session.status !== "member") return failed(sessionMessage(session));

  const result = await insertThread(session.client, {
    bookSlug,
    topic: topic.topic,
    body: body.body,
  });
  if (!result.ok) {
    return failed(failureMessage("openThread", result.error, "write"));
  }
  // El slug ya se buscó en la base al escribir: es el libro del hilo.
  updateTag(threadsTag(bookSlug));
  redirect(await actionPath(routes.thread(bookSlug, result.value.id)));
}

/** Lee un id de hilo que llega del cliente; `null` si no es un UUID. */
function threadIdFrom(value: unknown): string | null {
  return typeof value === "string" && isUuid(value) ? value : null;
}

type ThreadChangeOutcome =
  { ok: true; bookSlug: string } | { ok: false; message: string };

/** Traduce el resultado de cambiar un hilo y refresca la lista de su libro. */
function applyThreadChange(
  operation: string,
  kind: CommunityOperation,
  result: WriteResult<ThreadChange>,
): ThreadChangeOutcome {
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage(operation, result.error, kind),
    };
  }
  if (result.value.kind === "missing") {
    return { ok: false, message: COMMUNITY_MESSAGES.goneOrNotAllowed };
  }
  updateTag(threadsTag(result.value.bookSlug));
  return { ok: true, bookSlug: result.value.bookSlug };
}

/** Cambia el tema y el mensaje de un hilo propio. */
export async function editThread(
  _previous: EditCommentState,
  formData: FormData,
): Promise<EditCommentState> {
  const threadId = threadIdFrom(formText(formData, THREAD_FIELDS.threadId));
  if (threadId === null) {
    return { status: "error", message: COMMUNITY_MESSAGES.unavailable };
  }
  const topic = validateThreadTopic(formText(formData, THREAD_FIELDS.topic));
  if (!topic.ok) return { status: "error", message: topic.error };
  const body = validateCommentBody(formText(formData, THREAD_FIELDS.body));
  if (!body.ok) return { status: "error", message: body.error };

  const session = await readSession("editThread");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session) };
  }
  const outcome = applyThreadChange(
    "editThread",
    "write",
    await updateThread(session.client, threadId, topic.topic, body.body),
  );
  return outcome.ok
    ? { status: "saved", savedAt: Date.now() }
    : { status: "error", message: outcome.message };
}

/** Borra un hilo propio o, siendo autor, cualquiera; luego lleva a la ficha del libro. */
export async function removeThread(
  rawThreadId: unknown,
): Promise<CommunityActionResult> {
  const threadId = threadIdFrom(rawThreadId);
  if (threadId === null) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession("removeThread");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  const outcome = applyThreadChange(
    "removeThread",
    "write",
    await deleteThread(session.client, threadId),
  );
  if (!outcome.ok) return outcome;
  updateTag(
    commentsTag({ kind: "thread", bookSlug: outcome.bookSlug, threadId }),
  );
  // `replace`: volver atrás no debe llevar a la página de un hilo que ya no existe.
  redirect(
    await actionPath(routes.book(outcome.bookSlug)),
    RedirectType.replace,
  );
}

/** Reporta un hilo ajeno. */
export async function reportThread(
  rawThreadId: unknown,
): Promise<CommunityActionResult> {
  const threadId = threadIdFrom(rawThreadId);
  if (threadId === null) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession("reportThread");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  const outcome = applyThreadChange(
    "reportThread",
    "report",
    await insertThreadReport(session.client, threadId),
  );
  return outcome.ok ? { ok: true } : outcome;
}
