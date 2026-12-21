/**
 * Traducción de los errores de la base al publicar un Quote (spec 0006). Lo que no es
 * propio de Citar (sesión, límites, cuentas nuevas) lo traduce la comunidad.
 */
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";
import { CITE_MESSAGES } from "@/features/cite/cite-model";

const RAISE_EXCEPTION = "P0001";

const RULE_MESSAGES: Readonly<Record<string, string>> = {
  jf_duplicate_quote: CITE_MESSAGES.duplicate,
  jf_fragment_not_found: CITE_MESSAGES.fragmentNotFound,
  jf_invalid_quote: CITE_MESSAGES.invalidQuote,
  jf_invalid_note: CITE_MESSAGES.noteTooLong,
  jf_too_many_links: CITE_MESSAGES.noteTooManyLinks,
};

/** Mensaje de una regla de los Quotes, o `null` si el error no es de una de ellas. */
export function citeRuleMessage(error: DatabaseErrorInfo): string | null {
  if (error.code !== RAISE_EXCEPTION) return null;
  return RULE_MESSAGES[error.message] ?? null;
}
