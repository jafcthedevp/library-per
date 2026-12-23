"use server";

/**
 * Server Actions del Estudio (spec 0004). Cada una valida la entrada, vuelve a leer la
 * sesión y exige el rol de autor, escribe con la sesión (la base pone dueño, posición,
 * slug y número) y traduce el error. Crear lleva al capítulo nuevo. Crear y guardar no
 * cambian nada público (un libro nuevo queda oculto y lo guardado no se ve hasta
 * publicar), así que no se invalida la caché del catálogo; publicar y crear o quitar
 * Quotes sí.
 */
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { CATALOG_TAG, profileTag } from "@/lib/data/cache-tags";
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";
import { deleteQuote } from "@/lib/data/quote-writes";
import {
  queryChapterText,
  queryChapterVersion,
  type ChapterText,
  type ChapterVersion,
} from "@/lib/data/studio-queries";
import {
  createOwnBook,
  createOwnChapter,
  createQuotes,
  deleteLastChapter,
  discardChapterChanges,
  publishChapter,
  saveChapter,
} from "@/lib/data/studio-writes";
import { isBookSlug } from "@/lib/domain/identifiers";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import { refreshQuote } from "@/features/quotes/quote-cache";
import {
  readChapterRef,
  type ChapterActionFailure,
  type DeleteChapterResult,
  type DiscardChangesResult,
  type PublishChapterResult,
} from "@/features/studio/chapter-actions-model";
import {
  readSaveChapterInput,
  type SaveChapterResult,
} from "@/features/studio/chapter-editor-model";
import { blocksToText } from "@/features/studio/chapter-text-model";
import {
  readCreateQuotesInput,
  readQuoteRef,
  type CreateQuotesResult,
  type DeleteQuoteResult,
} from "@/features/studio/quote-picker-model";
import {
  isStaleChapterError,
  STUDIO_MESSAGES,
  type StudioOperation,
} from "@/features/studio/studio-errors";
import {
  readNewBookInput,
  slugify,
  validateNewBook,
  type NewBookState,
} from "@/features/studio/new-book-model";
import {
  NEW_CHAPTER_FIELDS,
  type NewChapterState,
} from "@/features/studio/studio-model";
import {
  readAuthorSession,
  readStudioQuery,
  studioFailureMessage,
} from "@/features/studio/studio-session";
import { actionPath } from "@/lib/i18n/action-language";

/** Crea un libro propio con su capítulo 1 y abre ese capítulo. */
export async function createBook(
  _previous: NewBookState,
  formData: FormData,
): Promise<NewBookState> {
  const values = readNewBookInput(formData);
  const validation = validateNewBook(values);
  if (!validation.ok) {
    return {
      status: "error",
      values,
      errors: validation.errors,
      message: null,
    };
  }
  const failed = (message: string): NewBookState => ({
    status: "error",
    values,
    errors: {},
    message,
  });

  const session = await readAuthorSession("create-book");
  if (session.status !== "author") return failed(session.message);

  const { book } = validation;
  const result = await createOwnBook(session.client, {
    ...book,
    baseSlug: slugify(book.title),
  });
  if (!result.ok) {
    return failed(studioFailureMessage("create-book", result.error));
  }
  redirect(await actionPath(routes.studioChapter(result.value, 1)));
}

/** Añade un capítulo en borrador al final del libro y lo abre. */
export async function createChapter(
  _previous: NewChapterState,
  formData: FormData,
): Promise<NewChapterState> {
  const bookSlug = formText(formData, NEW_CHAPTER_FIELDS.bookSlug);
  if (!isBookSlug(bookSlug)) {
    return { status: "error", message: STUDIO_MESSAGES.bookUnavailable };
  }

  const session = await readAuthorSession("create-chapter");
  if (session.status !== "author") {
    return { status: "error", message: session.message };
  }

  const result = await createOwnChapter(session.client, bookSlug);
  if (!result.ok) {
    return {
      status: "error",
      message: studioFailureMessage("create-chapter", result.error),
    };
  }
  redirect(await actionPath(routes.studioChapter(bookSlug, result.value)));
}

/**
 * Guardado automático del editor. `input` llega de la red: se valida entero. Si otra
 * pestaña cambió el capítulo, responde `conflict` y el editor deja de guardar. Al guardar
 * refresca el Estudio (estado "cambios sin publicar", recuento de la barra lateral y la
 * página que guarda el navegador para volver atrás).
 */
export async function autosaveChapter(
  input: unknown,
): Promise<SaveChapterResult> {
  const parsed = readSaveChapterInput(input);
  if (!parsed.ok) return { status: "failed", message: parsed.message };

  const session = await readAuthorSession("save-chapter");
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }

  const result = await saveChapter(session.client, {
    chapterId: parsed.chapterId,
    title: parsed.title,
    blocks: parsed.blocks,
    expectedVersion: parsed.version,
  });
  if (!result.ok) {
    if (isStaleChapterError(result.error)) {
      return { status: "conflict", message: STUDIO_MESSAGES.chapterChanged };
    }
    return {
      status: "failed",
      message: studioFailureMessage("save-chapter", result.error),
    };
  }
  refresh();
  return { status: "saved", version: result.value };
}

const CHAPTER_CHANGED: ChapterActionFailure = {
  status: "conflict",
  message: STUDIO_MESSAGES.chapterChanged,
};

/** Un error de la base al publicar, descartar o borrar: conflicto de versión u otro. */
function actionFailure(
  operation: StudioOperation,
  error: DatabaseErrorInfo,
): ChapterActionFailure {
  if (isStaleChapterError(error)) return CHAPTER_CHANGED;
  return { status: "failed", message: studioFailureMessage(operation, error) };
}

/**
 * Publica lo que muestra el editor: primero lo guarda (con su versión, como el guardado
 * automático) y después publica esa versión exacta. Invalida la caché del catálogo para
 * que la galería, la ficha y el lector lo muestren sin redeploy.
 */
export async function publishChapterDraft(
  input: unknown,
): Promise<PublishChapterResult> {
  const parsed = readSaveChapterInput(input);
  if (!parsed.ok) return { status: "failed", message: parsed.message };

  const session = await readAuthorSession("publish-chapter");
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }

  const saved = await saveChapter(session.client, {
    chapterId: parsed.chapterId,
    title: parsed.title,
    blocks: parsed.blocks,
    expectedVersion: parsed.version,
  });
  if (!saved.ok) return actionFailure("publish-chapter", saved.error);

  const published = await publishChapter(
    session.client,
    parsed.chapterId,
    saved.value,
  );
  if (!published.ok) {
    refresh();
    const failure = actionFailure("publish-chapter", published.error);
    return failure.status === "conflict"
      ? failure
      : {
          status: "not-published",
          version: saved.value,
          message: failure.message,
        };
  }
  updateTag(CATALOG_TAG);
  refresh();
  return { status: "published", version: published.value };
}

/**
 * Descarta los cambios sin publicar que vio el editor y devuelve la versión publicada
 * para que vuelva a ella. Lo publicado no cambia, así que la caché del catálogo sigue.
 */
export async function discardChapterDraft(
  input: unknown,
): Promise<DiscardChangesResult> {
  const parsed = readChapterRef(input);
  if (!parsed.ok) return { status: "failed", message: parsed.message };

  const session = await readAuthorSession("discard-changes");
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }

  const current = await readStudioQuery<ChapterVersion | null>(
    "discard-changes",
    () => queryChapterVersion(session.client, parsed.chapterId),
  );
  if (!current.ok) return { status: "failed", message: current.message };
  if (
    current.value === null ||
    !current.value.hasPendingChanges ||
    current.value.version !== parsed.version
  ) {
    return CHAPTER_CHANGED;
  }

  const discarded = await discardChapterChanges(
    session.client,
    parsed.chapterId,
  );
  if (!discarded.ok) return actionFailure("discard-changes", discarded.error);
  if (!discarded.value) return CHAPTER_CHANGED;
  refresh();

  const published = await readStudioQuery<ChapterText | null>(
    "discard-changes",
    () => queryChapterText(session.client, parsed.chapterId),
  );
  if (!published.ok) return { status: "failed", message: published.message };
  const text =
    published.value === null ? null : blocksToText(published.value.blocks);
  if (published.value === null || text === null) return CHAPTER_CHANGED;
  return {
    status: "discarded",
    title: published.value.title,
    text,
    version: published.value.version,
  };
}

/**
 * Borra el capítulo si es el último, está en borrador, no es el primero y nadie lo cambió
 * desde que el editor lo vio. Devuelve el número del anterior, que el editor abre. Un
 * borrador no es público, así que la caché del catálogo sigue.
 */
export async function deleteChapterDraft(
  input: unknown,
): Promise<DeleteChapterResult> {
  const parsed = readChapterRef(input);
  if (!parsed.ok) return { status: "failed", message: parsed.message };

  const session = await readAuthorSession("delete-chapter");
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }

  const current = await readStudioQuery<ChapterVersion | null>(
    "delete-chapter",
    () => queryChapterVersion(session.client, parsed.chapterId),
  );
  if (!current.ok) return { status: "failed", message: current.message };
  const chapter = current.value;
  if (chapter === null || chapter.version !== parsed.version) {
    return CHAPTER_CHANGED;
  }
  if (chapter.status === "publicado") {
    return { status: "failed", message: STUDIO_MESSAGES.chapterPublished };
  }
  if (chapter.number <= 1) {
    return { status: "failed", message: STUDIO_MESSAGES.firstChapter };
  }

  const deleted = await deleteLastChapter(session.client, parsed.chapterId);
  if (!deleted.ok) return actionFailure("delete-chapter", deleted.error);
  if (!deleted.value) return CHAPTER_CHANGED;
  return { status: "deleted", previousChapterNumber: chapter.number - 1 };
}

/**
 * Crea los Quotes marcados de un capítulo publicado, todos o ninguno, al final del feed.
 * Invalida la caché del catálogo (el feed y el lector los muestran al momento) y la del
 * perfil del autor, que también los lista.
 */
export async function createChapterQuotes(
  input: unknown,
): Promise<CreateQuotesResult> {
  const parsed = readCreateQuotesInput(input);
  if (!parsed.ok) return { status: "failed", message: parsed.message };

  const session = await readAuthorSession("create-quotes");
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }

  const result = await createQuotes(
    session.client,
    parsed.chapterId,
    parsed.texts,
  );
  if (!result.ok) {
    return {
      status: "failed",
      message: studioFailureMessage("create-quotes", result.error),
    };
  }
  updateTag(CATALOG_TAG);
  updateTag(profileTag(session.userId));
  refresh();
  return { status: "created", count: result.value.length };
}

/** Quita un Quote del autor (con sus Me gusta y comentarios) y lo saca del feed. */
export async function removeChapterQuote(
  input: unknown,
): Promise<DeleteQuoteResult> {
  const parsed = readQuoteRef(input);
  if (!parsed.ok) return { status: "failed", message: parsed.message };

  const session = await readAuthorSession("delete-quote");
  if (session.status !== "author") {
    return { status: "failed", message: session.message };
  }

  const result = await deleteQuote(session.client, parsed.quoteId);
  if (!result.ok) {
    return {
      status: "failed",
      message: studioFailureMessage("delete-quote", result.error),
    };
  }
  refresh();
  if (result.value.kind === "missing") {
    return { status: "failed", message: STUDIO_MESSAGES.quoteGone };
  }
  refreshQuote(result.value);
  return { status: "deleted" };
}
