"use server";

/**
 * Server Actions del Estudio (spec 0004, parte 1). Cada una valida la entrada, vuelve a
 * leer la sesión y exige el rol de autor, escribe con la sesión (la base pone dueño,
 * posición, slug y número) y traduce el error. Crear lleva al capítulo nuevo. Un libro
 * nuevo no cambia nada público (queda oculto hasta publicar), así que no se invalida la
 * caché del catálogo.
 */
import { redirect } from "next/navigation";

import { createOwnBook, createOwnChapter } from "@/lib/data/studio-writes";
import { isBookSlug } from "@/lib/domain/identifiers";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";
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
  studioFailureMessage,
} from "@/features/studio/studio-session";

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
  redirect(routes.studioChapter(result.value, 1));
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
  redirect(routes.studioChapter(bookSlug, result.value));
}
