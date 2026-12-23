"use server";

/**
 * Server Actions que ajustan Para ti (spec 0007): "No me interesa" y silenciar. Validan
 * en el servidor y vuelven a leer la sesión; RLS solo deja tocar lo propio.
 */
import { refresh } from "next/cache";

import type { WriteResult } from "@/lib/data/community-writes";
import {
  dismissQuote,
  muteAccount,
  saveFavoriteCategories,
  undoDismissQuote,
  unmuteAccount,
} from "@/lib/data/feed-writes";
import { parseFavoriteCategories } from "@/lib/domain/for-you";
import { isQuoteId, isUuid } from "@/lib/domain/identifiers";
import {
  failureMessage,
  readSession,
  sessionMessage,
  type Session,
} from "@/features/comments/action-session";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { COMMUNITY_MESSAGES } from "@/features/comments/community-errors";
import {
  GENRE_MESSAGES,
  type GenresState,
} from "@/features/quotes/favorite-genres-model";

type MemberSession = Extract<Session, { status: "member" }>;

/** Valida el id, lee la sesión y aplica la escritura; traduce los errores de la base. */
async function applyChange(
  operation: string,
  rawId: unknown,
  isValidId: (value: string) => boolean,
  write: (session: MemberSession, id: string) => Promise<WriteResult<null>>,
): Promise<CommunityActionResult> {
  if (typeof rawId !== "string" || !isValidId(rawId)) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession(operation);
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  const result = await write(session, rawId);
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage(operation, result.error, "write"),
    };
  }
  return { ok: true };
}

/** "No me interesa": el Quote no vuelve a salir en Para ti ni en Este libro. */
export async function dismissFeedQuote(
  quoteId: unknown,
): Promise<CommunityActionResult> {
  return applyChange("dismissFeedQuote", quoteId, isQuoteId, (session, id) =>
    dismissQuote(session.client, id),
  );
}

/** Deshace "No me interesa". */
export async function undoDismissFeedQuote(
  quoteId: unknown,
): Promise<CommunityActionResult> {
  return applyChange(
    "undoDismissFeedQuote",
    quoteId,
    isQuoteId,
    (session, id) => undoDismissQuote(session.client, session.userId, id),
  );
}

/** Silencia a la dueña de un Quote: sus Quotes salen de Para ti, Este libro y Siguiendo. */
export async function muteQuoteOwner(
  profileId: unknown,
): Promise<CommunityActionResult> {
  return applyChange("muteQuoteOwner", profileId, isUuid, (session, id) =>
    muteAccount(session.client, id),
  );
}

/** Deja de silenciar a una cuenta (desde Editar perfil, que se vuelve a leer). */
export async function unmuteProfile(
  profileId: unknown,
): Promise<CommunityActionResult> {
  const result = await applyChange(
    "unmuteProfile",
    profileId,
    isUuid,
    (session, id) => unmuteAccount(session.client, session.userId, id),
  );
  if (result.ok) refresh();
  return result;
}

/** Guarda los géneros favoritos (casillas `categories`; ninguna es válido). */
export async function saveFavoriteGenres(
  _previous: GenresState,
  formData: FormData,
): Promise<GenresState> {
  const values = formData
    .getAll("categories")
    .filter((value) => typeof value === "string");
  const parsed = parseFavoriteCategories(values);
  if (!parsed.ok) {
    return {
      status: "error",
      message:
        parsed.reason === "too-many"
          ? GENRE_MESSAGES.tooMany
          : COMMUNITY_MESSAGES.unavailable,
    };
  }
  const session = await readSession("saveFavoriteGenres");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session) };
  }
  const result = await saveFavoriteCategories(
    session.client,
    session.userId,
    parsed.categories,
  );
  if (!result.ok) {
    return {
      status: "error",
      message: failureMessage("saveFavoriteGenres", result.error, "write"),
    };
  }
  return { status: "saved" };
}
