"use server";

/**
 * Reacciones al libro y al capítulo (spec 0003, paso 2, bloque 4). Como las demás
 * acciones de la comunidad: vuelve a leer la sesión, valida la entrada, escribe con la
 * sesión y traduce el error. Después la página vuelve a leer la reacción propia (y, en
 * el libro, el recuento), y el cambio optimista queda confirmado con datos reales.
 */
import { refresh, updateTag } from "next/cache";

import { reactionsTag } from "@/lib/data/cache-tags";
import { writeReaction } from "@/lib/data/reaction-writes";
import { isReactionKind, parseReactionTarget } from "@/lib/domain/identifiers";
import {
  failureMessage,
  readSession,
  sessionMessage,
} from "@/features/comments/action-session";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { COMMUNITY_MESSAGES } from "@/features/comments/community-errors";

/** Deja la reacción de quien mira en `kind`, o la quita con `null`. */
export async function chooseReaction(
  rawTarget: unknown,
  kind: unknown,
): Promise<CommunityActionResult> {
  const target = parseReactionTarget(rawTarget);
  if (target === null || (kind !== null && !isReactionKind(kind))) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }

  const session = await readSession("chooseReaction");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }

  const result = await writeReaction(
    session.client,
    session.userId,
    target,
    kind,
  );
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage("chooseReaction", result.error, "write"),
    };
  }
  if (target.kind === "book") {
    // El recuento del libro está en caché. El slug ya se buscó en la base al escribir:
    // es el del libro de la fila. `updateTag` también vuelve a renderizar la página.
    updateTag(reactionsTag(target.bookSlug));
  } else {
    // El capítulo no muestra números: basta con volver a leer la reacción propia.
    refresh();
  }
  return { ok: true };
}
