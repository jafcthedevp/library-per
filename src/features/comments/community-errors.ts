/**
 * Traducción de los errores de la base al escribir en la comunidad (spec 0003, paso 2).
 * Las reglas viven en la base (triggers y RLS) y llegan como códigos `jf_*` o como
 * códigos de Postgres y PostgREST; aquí se convierten en lo que ve el lector.
 */

import type { DatabaseErrorInfo } from "@/lib/data/community-writes";

/** Qué se intentaba: un duplicado (`23505`) solo tiene sentido explicado al reportar. */
export type CommunityOperation = "write" | "report";

export const COMMUNITY_MESSAGES = {
  rateLimited: "Vas muy rápido. Espera un momento.",
  duplicate: "Ya publicaste este comentario.",
  tooManyLinks: "Máximo 2 enlaces por comentario.",
  linksNewAccount:
    "Las cuentas nuevas pueden publicar enlaces después de 24 horas.",
  nameRequired: "Elige tu nombre público antes de comentar.",
  usernameRequired: "Completa tu cuenta: elige tu @usuario.",
  sessionEnded: "Tu sesión terminó. Entra de nuevo.",
  unavailable: "Este contenido ya no está disponible.",
  notAllowed: "No puedes hacer esto.",
  alreadyReported: "Ya lo reportaste.",
  goneOrNotAllowed: "Ya no está disponible o no puedes cambiarlo.",
  unknown: "No pudimos guardar el cambio. Inténtalo de nuevo.",
} as const;

export type CommunityMessage =
  (typeof COMMUNITY_MESSAGES)[keyof typeof COMMUNITY_MESSAGES];

/** Errores propios de los triggers (`raise exception ... message = 'jf_*'`, código P0001). */
const RULE_MESSAGES: Readonly<Record<string, CommunityMessage>> = {
  jf_rate_limited: COMMUNITY_MESSAGES.rateLimited,
  jf_duplicate: COMMUNITY_MESSAGES.duplicate,
  jf_too_many_links: COMMUNITY_MESSAGES.tooManyLinks,
  jf_links_new_account: COMMUNITY_MESSAGES.linksNewAccount,
  jf_name_required: COMMUNITY_MESSAGES.nameRequired,
  jf_username_required: COMMUNITY_MESSAGES.usernameRequired,
  jf_auth_required: COMMUNITY_MESSAGES.sessionEnded,
  jf_target_unavailable: COMMUNITY_MESSAGES.unavailable,
  jf_reply_depth: COMMUNITY_MESSAGES.unavailable,
  jf_reply_target_mismatch: COMMUNITY_MESSAGES.unavailable,
  jf_not_owner: COMMUNITY_MESSAGES.notAllowed,
  jf_author_only: COMMUNITY_MESSAGES.notAllowed,
  jf_cannot_follow_self: COMMUNITY_MESSAGES.notAllowed,
  jf_cannot_report_own: COMMUNITY_MESSAGES.notAllowed,
};

/** PostgREST rechazó el token: inválido (PGRST301) o vencido (PGRST303). */
const SESSION_ERROR_CODES: ReadonlySet<string> = new Set([
  "PGRST301",
  "PGRST303",
]);

/** Postgres: sin permiso sobre la columna o la fila nueva no cumple RLS. */
const INSUFFICIENT_PRIVILEGE = "42501";
const UNIQUE_VIOLATION = "23505";
const RAISE_EXCEPTION = "P0001";

/**
 * Mensaje para el lector. Devuelve `unknown` si el error no es una regla conocida:
 * quien llama registra entonces el código (nunca el texto del comentario ni el correo).
 */
export function communityErrorMessage(
  error: DatabaseErrorInfo,
  operation: CommunityOperation,
): CommunityMessage {
  if (error.code === RAISE_EXCEPTION) {
    return RULE_MESSAGES[error.message] ?? COMMUNITY_MESSAGES.unknown;
  }
  if (SESSION_ERROR_CODES.has(error.code)) {
    return COMMUNITY_MESSAGES.sessionEnded;
  }
  if (error.code === INSUFFICIENT_PRIVILEGE) {
    return COMMUNITY_MESSAGES.notAllowed;
  }
  if (error.code === UNIQUE_VIOLATION && operation === "report") {
    return COMMUNITY_MESSAGES.alreadyReported;
  }
  return COMMUNITY_MESSAGES.unknown;
}
