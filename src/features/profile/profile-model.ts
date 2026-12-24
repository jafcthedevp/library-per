/** Textos y estado de los perfiles y de las listas de seguidores (spec 0006). Sin React. */
import { BIO_MAX_LENGTH } from "@/lib/domain/profiles";
import { characterCount } from "@/lib/domain/text";
import type {
  FollowEntry,
  FollowListKind,
  FollowPage,
} from "@/lib/domain/types";

import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";

export const PROFILE_MESSAGES = {
  bioTooLong: `La biografía puede tener hasta ${BIO_MAX_LENGTH} caracteres.`,
  bioTooManyLinks: "Máximo 2 enlaces en la biografía.",
  usernameRecent: "Solo puedes cambiar tu @usuario una vez cada 30 días.",
  listFailed: "No pudimos cargar más. Inténtalo de nuevo.",
} as const;

type ProfileTexts = Dictionary["profile"];

export function followListTitle(
  texts: Pick<ProfileTexts, "followersTitle" | "followingTitle">,
  kind: FollowListKind,
  name: string,
): string {
  const template =
    kind === "followers" ? texts.followersTitle : texts.followingTitle;
  return fillText(template, { name });
}

export function emptyFollowList(
  texts: Pick<ProfileTexts, "followersEmpty" | "followingEmpty">,
  kind: FollowListKind,
  name: string,
): string {
  const template =
    kind === "followers" ? texts.followersEmpty : texts.followingEmpty;
  return fillText(template, { name });
}

/** Contador de la biografía, siempre visible: "12/160 caracteres". */
export function bioCounterLabel(template: string, text: string): string {
  return fillText(template, {
    count: characterCount(text.trim()),
    max: BIO_MAX_LENGTH,
  });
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
