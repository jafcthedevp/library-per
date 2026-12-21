/**
 * Traducción de los errores de la base al editar el perfil (spec 0006). Lo que no es
 * propio del perfil (sesión, límites, cuentas nuevas) lo traduce la comunidad.
 */
import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";
import { PROFILE_MESSAGES } from "@/features/profile/profile-model";

/** Un `@usuario` ocupado llega como el índice único de `profiles.username`. */
const UNIQUE_VIOLATION = "23505";
const RAISE_EXCEPTION = "P0001";

const RULE_MESSAGES: Readonly<Record<string, string>> = {
  jf_username_recent: PROFILE_MESSAGES.usernameRecent,
  jf_username_reserved: AUTH_MESSAGES.usernameReserved,
  jf_invalid_username: AUTH_MESSAGES.invalidUsername,
  jf_invalid_bio: PROFILE_MESSAGES.bioTooLong,
  jf_too_many_links: PROFILE_MESSAGES.bioTooManyLinks,
};

/** Mensaje de una regla del perfil, o `null` si el error no es de una de ellas. */
export function profileRuleMessage(error: DatabaseErrorInfo): string | null {
  if (error.code === UNIQUE_VIOLATION) return AUTH_MESSAGES.usernameTaken;
  if (error.code !== RAISE_EXCEPTION) return null;
  return RULE_MESSAGES[error.message] ?? null;
}
