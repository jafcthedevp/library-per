/**
 * Traducción de los errores de la base en el Estudio (spec 0004, "Mensajes de error").
 * Las reglas viven en las funciones y políticas de la base y llegan como códigos `jf_*`
 * o como códigos de Postgres y PostgREST.
 */
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";

/** Qué se intentaba: decide el mensaje de un error desconocido. */
export type StudioOperation =
  | "create-book"
  | "create-chapter"
  | "save-chapter"
  | "publish-chapter"
  | "discard-changes"
  | "delete-chapter"
  | "create-quotes"
  | "delete-quote"
  | "unhide-reported"
  | "dismiss-reports"
  | "delete-reported";

export const STUDIO_MESSAGES = {
  sessionEnded: "Tu sesión terminó. Entra de nuevo.",
  notAllowed: "No puedes hacer esto.",
  bookUnavailable: "Este libro ya no está disponible.",
  chapterChanged:
    "Este capítulo cambió en otra pestaña. Recarga para ver la última versión.",
  emptyChapter: "Escribe algo antes de publicar.",
  noChanges: "No hay cambios que publicar.",
  chapterPublished: "Un capítulo publicado no se borra.",
  notLastChapter: "Solo se puede borrar el último capítulo.",
  firstChapter:
    "El capítulo 1 no se borra: el libro se quedaría sin capítulos.",
  quotesNeedPublished:
    "Los Quotes se eligen cuando el capítulo está publicado.",
  fragmentNotPublished: "Ese fragmento aún no está publicado.",
  duplicateQuote: "Ese fragmento ya es un Quote.",
  invalidQuote: "Un Quote admite de 1 a 280 caracteres.",
  noFragments: "Marca al menos un fragmento.",
  quoteGone: "Este Quote ya no existe.",
  unknown: {
    "create-book": "No pudimos crear el libro. Inténtalo de nuevo.",
    "create-chapter": "No pudimos crear el capítulo. Inténtalo de nuevo.",
    "save-chapter": "No se pudo guardar.",
    "publish-chapter": "No pudimos publicar. Inténtalo de nuevo.",
    "discard-changes": "No pudimos descartar los cambios. Inténtalo de nuevo.",
    "delete-chapter": "No pudimos borrar el capítulo. Inténtalo de nuevo.",
    "create-quotes": "No pudimos crear los Quotes. Inténtalo de nuevo.",
    "delete-quote": "No pudimos quitar el Quote. Inténtalo de nuevo.",
    "unhide-reported": "No pudimos volver a mostrarlo. Inténtalo de nuevo.",
    "dismiss-reports": "No pudimos descartar los reportes. Inténtalo de nuevo.",
    "delete-reported": "No pudimos borrarlo. Inténtalo de nuevo.",
  },
} as const;

const RULE_MESSAGES: Readonly<Record<string, string>> = {
  jf_auth_required: STUDIO_MESSAGES.sessionEnded,
  jf_author_only: STUDIO_MESSAGES.notAllowed,
  jf_not_owner: STUDIO_MESSAGES.notAllowed,
  jf_target_unavailable: STUDIO_MESSAGES.bookUnavailable,
  jf_empty_chapter: STUDIO_MESSAGES.emptyChapter,
  jf_no_changes: STUDIO_MESSAGES.noChanges,
  jf_chapter_published: STUDIO_MESSAGES.chapterPublished,
  jf_not_last_chapter: STUDIO_MESSAGES.notLastChapter,
  jf_not_published: STUDIO_MESSAGES.quotesNeedPublished,
  jf_fragment_not_found: STUDIO_MESSAGES.fragmentNotPublished,
  jf_duplicate_quote: STUDIO_MESSAGES.duplicateQuote,
  jf_invalid_quote: STUDIO_MESSAGES.invalidQuote,
};

/** PostgREST rechazó el token: inválido (PGRST301) o vencido (PGRST303). */
const SESSION_ERROR_CODES: ReadonlySet<string> = new Set([
  "PGRST301",
  "PGRST303",
]);
const INSUFFICIENT_PRIVILEGE = "42501";
const UNIQUE_VIOLATION = "23505";
const RAISE_EXCEPTION = "P0001";

export interface StudioErrorTranslation {
  message: string;
  /** `false` si el error no es una regla conocida: quien llama registra su código. */
  known: boolean;
}

export function studioErrorMessage(
  error: DatabaseErrorInfo,
  operation: StudioOperation,
): StudioErrorTranslation {
  const rule =
    error.code === RAISE_EXCEPTION ? RULE_MESSAGES[error.message] : undefined;
  if (rule !== undefined) return { message: rule, known: true };
  if (SESSION_ERROR_CODES.has(error.code)) {
    return { message: STUDIO_MESSAGES.sessionEnded, known: true };
  }
  if (error.code === INSUFFICIENT_PRIVILEGE) {
    return { message: STUDIO_MESSAGES.notAllowed, known: true };
  }
  // Otra pestaña creó el mismo Quote entre la comprobación y la inserción.
  if (error.code === UNIQUE_VIOLATION && operation === "create-quotes") {
    return { message: STUDIO_MESSAGES.duplicateQuote, known: true };
  }
  return { message: STUDIO_MESSAGES.unknown[operation], known: false };
}

/**
 * ¿Otra pestaña guardó, publicó o descartó antes? (`save_chapter` comparó la versión). El
 * editor deja de guardar en vez de reintentar: reintentar pisaría el texto más reciente.
 */
export function isStaleChapterError(error: DatabaseErrorInfo): boolean {
  return error.code === RAISE_EXCEPTION && error.message === "jf_stale_chapter";
}
