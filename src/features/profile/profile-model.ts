/** Textos y estado de los perfiles y de las listas de seguidores (spec 0006). Sin React. */
import { formatDate, pluralize } from "@/lib/domain/books";
import { BIO_MAX_LENGTH } from "@/lib/domain/profiles";
import { characterCount } from "@/lib/domain/text";
import type {
  FollowEntry,
  FollowListKind,
  FollowPage,
} from "@/lib/domain/types";

export const PROFILE_MESSAGES = {
  bioTooLong: `La biografía puede tener hasta ${BIO_MAX_LENGTH} caracteres.`,
  bioTooManyLinks: "Máximo 2 enlaces en la biografía.",
  usernameRecent: "Solo puedes cambiar tu @usuario una vez cada 30 días.",
  listFailed: "No pudimos cargar más. Inténtalo de nuevo.",
} as const;

export function followersLabel(count: number): string {
  return pluralize(count, "seguidor", "seguidores");
}

export function followingLabel(count: number): string {
  return pluralize(count, "seguido", "seguidos");
}

export function followListTitle(kind: FollowListKind, name: string): string {
  return kind === "followers" ? `Seguidores de ${name}` : `Seguidos de ${name}`;
}

export function emptyFollowList(kind: FollowListKind, name: string): string {
  return kind === "followers"
    ? `Todavía nadie sigue a ${name}.`
    : `${name} todavía no sigue a nadie.`;
}

/** Contador de la biografía, siempre visible: "12/160". */
export function bioCounterLabel(text: string): string {
  return `${characterCount(text.trim())}/${BIO_MAX_LENGTH}`;
}

/** Aviso antes de cambiar el `@usuario`: el enlace viejo no redirige. */
export function usernameChangeWarning(current: string): string {
  return `Si lo cambias, los enlaces a @${current} dejarán de funcionar y otra persona podrá usar ese nombre. No podrás cambiarlo otra vez hasta dentro de 30 días.`;
}

export function usernameLockedNote(availableAt: string): string {
  return `Podrás cambiarlo el ${formatDate(availableAt)}.`;
}

/**
 * Añade una página a la lista sin repetir personas: si alguien empezó o dejó de seguir
 * mientras tanto, la primera página pudo cambiar.
 */
export function mergeFollowEntries(
  shown: readonly FollowEntry[],
  added: readonly FollowEntry[],
): readonly FollowEntry[] {
  const ids = new Set(shown.map((entry) => entry.person.id));
  return [...shown, ...added.filter((entry) => !ids.has(entry.person.id))];
}

export type FollowPageResult =
  { ok: true; page: FollowPage } | { ok: false; message: string };

export type BioState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "saved" };

export type UsernameState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "saved"; username: string };
