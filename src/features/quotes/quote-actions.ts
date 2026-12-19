"use server";

/** Me gusta de los Quotes del feed (spec 0003, paso 2, bloque 4). */
import { refresh } from "next/cache";

import { writeQuoteLike } from "@/lib/data/reaction-writes";
import { isQuoteId } from "@/lib/domain/identifiers";
import {
  failureMessage,
  readSession,
  sessionMessage,
} from "@/features/comments/action-session";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { COMMUNITY_MESSAGES } from "@/features/comments/community-errors";

/**
 * Marca (`liked = true`) o quita el Me gusta de quien mira en un Quote. El feed no
 * muestra el número, así que no hay caché que invalidar: `refresh` solo vuelve a leer
 * los Me gusta propios para confirmar el cambio optimista.
 */
export async function toggleQuoteLike(
  quoteId: unknown,
  liked: unknown,
): Promise<CommunityActionResult> {
  if (
    typeof quoteId !== "string" ||
    !isQuoteId(quoteId) ||
    typeof liked !== "boolean"
  ) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }

  const session = await readSession("toggleQuoteLike");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }

  const result = await writeQuoteLike(
    session.client,
    session.userId,
    quoteId,
    liked,
  );
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage("toggleQuoteLike", result.error, "write"),
    };
  }
  refresh();
  return { ok: true };
}
