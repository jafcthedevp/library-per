/**
 * Publicar, descartar cambios y borrar el último borrador desde el Estudio (spec 0004,
 * bloque 4): qué envía el editor, qué responde cada Server Action y qué botones se
 * ofrecen. Sin React.
 */
import { isTimestamp, isUuid } from "@/lib/domain/identifiers";
import type { ChapterStatus } from "@/lib/domain/types";
import { MALFORMED_SAVE_MESSAGE } from "@/features/studio/chapter-editor-model";

/** Lo que responden publicar, descartar y borrar cuando no salen bien. */
export type ChapterActionFailure =
  | { status: "conflict"; message: string }
  | { status: "failed"; message: string };

/**
 * Publicar guarda antes lo que muestra el editor y devuelve la versión nueva. Si guardó
 * pero no pudo publicar (`not-published`), devuelve la versión de lo guardado para que el
 * editor siga guardando con ella.
 */
export type PublishChapterResult =
  | { status: "published"; version: string }
  | { status: "not-published"; version: string; message: string }
  | ChapterActionFailure;

/** Descartar devuelve la versión publicada para que el editor vuelva a ella. */
export type DiscardChangesResult =
  | { status: "discarded"; title: string; text: string; version: string }
  | ChapterActionFailure;

/** Al borrar, el editor abre el capítulo anterior. */
export type DeleteChapterResult =
  { status: "deleted"; previousChapterNumber: number } | ChapterActionFailure;

/** Capítulo y versión que vio el editor (descartar y borrar). */
export interface ChapterRef {
  chapterId: string;
  version: string;
}

export type Parsed<T> = ({ ok: true } & T) | { ok: false; message: string };

/** Valida en el servidor el capítulo y la versión que llegan de la red. */
export function readChapterRef(value: unknown): Parsed<ChapterRef> {
  if (
    typeof value !== "object" ||
    value === null ||
    !("chapterId" in value) ||
    !("version" in value)
  ) {
    return { ok: false, message: MALFORMED_SAVE_MESSAGE };
  }
  const { chapterId, version } = value;
  if (
    typeof chapterId !== "string" ||
    typeof version !== "string" ||
    !isUuid(chapterId) ||
    !isTimestamp(version)
  ) {
    return { ok: false, message: MALFORMED_SAVE_MESSAGE };
  }
  return { ok: true, chapterId, version };
}

/** Qué acciones ofrece la cabecera del editor. */
export interface ChapterActionsOffer {
  /** "Publicar capítulo", "Publicar cambios" o nada. */
  publish: "chapter" | "changes" | null;
  discard: boolean;
  remove: boolean;
}

/**
 * Un borrador se publica y, si es el último y no el primero, se puede borrar (el
 * capítulo 1 no: el libro quedaría sin capítulos y sin forma de añadir uno desde la app).
 * Un publicado ofrece publicar cambios si los tiene (guardados o aún por guardar) y
 * descartarlos si ya están guardados.
 */
export function chapterActionsOffer(chapter: {
  status: ChapterStatus;
  number: number;
  isLast: boolean;
  hasPendingChanges: boolean;
  hasUnsavedChanges: boolean;
}): ChapterActionsOffer {
  if (chapter.status === "borrador") {
    return {
      publish: "chapter",
      discard: false,
      remove: chapter.isLast && chapter.number > 1,
    };
  }
  return {
    publish:
      chapter.hasPendingChanges || chapter.hasUnsavedChanges ? "changes" : null,
    discard: chapter.hasPendingChanges,
    remove: false,
  };
}
