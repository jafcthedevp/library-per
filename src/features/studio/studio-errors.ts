/**
 * Traducción de los errores de la base en el Estudio (spec 0004, "Mensajes de error").
 * Las reglas viven en las funciones y políticas de la base y llegan como códigos `jf_*`
 * o como códigos de Postgres y PostgREST.
 */
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";

/** Qué se intentaba: decide el mensaje de un error desconocido. */
export type StudioOperation = "create-book" | "create-chapter" | "save-chapter";

export const STUDIO_MESSAGES = {
  sessionEnded: "Tu sesión terminó. Entra de nuevo.",
  notAllowed: "No puedes hacer esto.",
  bookUnavailable: "Este libro ya no está disponible.",
  chapterChanged:
    "Este capítulo cambió en otra pestaña. Recarga para ver la última versión.",
  unknown: {
    "create-book": "No pudimos crear el libro. Inténtalo de nuevo.",
    "create-chapter": "No pudimos crear el capítulo. Inténtalo de nuevo.",
    "save-chapter": "No se pudo guardar.",
  },
} as const;

const RULE_MESSAGES: Readonly<Record<string, string>> = {
  jf_auth_required: STUDIO_MESSAGES.sessionEnded,
  jf_author_only: STUDIO_MESSAGES.notAllowed,
  jf_not_owner: STUDIO_MESSAGES.notAllowed,
  jf_target_unavailable: STUDIO_MESSAGES.bookUnavailable,
};

/** PostgREST rechazó el token: inválido (PGRST301) o vencido (PGRST303). */
const SESSION_ERROR_CODES: ReadonlySet<string> = new Set([
  "PGRST301",
  "PGRST303",
]);
const INSUFFICIENT_PRIVILEGE = "42501";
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
  return { message: STUDIO_MESSAGES.unknown[operation], known: false };
}

/**
 * ¿Otra pestaña guardó, publicó o descartó antes? (`save_chapter` comparó la versión). El
 * editor deja de guardar en vez de reintentar: reintentar pisaría el texto más reciente.
 */
export function isStaleChapterError(error: DatabaseErrorInfo): boolean {
  return error.code === RAISE_EXCEPTION && error.message === "jf_stale_chapter";
}
