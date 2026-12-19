/**
 * Lo propio de quien mira la página (spec 0003, paso 2), fuera de la caché compartida.
 * Sin sesión no hay ninguna petición: se devuelve el estado vacío.
 */
import "server-only";

import { createSessionClient } from "@/lib/auth/session-client";
import { getViewer } from "@/lib/auth/viewer";
import {
  queryOwnCommentLikes,
  queryOwnQuoteLikes,
  queryOwnReaction,
} from "@/lib/data/viewer-queries";
import {
  isValidCommentTarget,
  isValidReactionTarget,
} from "@/lib/domain/identifiers";
import type {
  CommentTarget,
  CommunityViewerState,
  ReactionKind,
  ReactionTarget,
} from "@/lib/domain/types";

/** Id del usuario con sesión, o `null` si mira como anónimo. */
async function viewerId(): Promise<string | null> {
  const viewer = await getViewer();
  return viewer.kind === "member" ? viewer.id : null;
}

export async function getOwnReaction(
  target: ReactionTarget,
): Promise<ReactionKind | null> {
  if (!isValidReactionTarget(target)) {
    throw new RangeError(
      `Destino de reacción inválido: ${JSON.stringify(target)}`,
    );
  }
  const userId = await viewerId();
  if (userId === null) return null;
  return queryOwnReaction(await createSessionClient(), userId, target);
}

export async function getOwnCommentLikes(
  target: CommentTarget,
): Promise<readonly string[]> {
  if (!isValidCommentTarget(target)) {
    throw new RangeError(
      `Destino de comentarios inválido: ${JSON.stringify(target)}`,
    );
  }
  const userId = await viewerId();
  if (userId === null) return [];
  return queryOwnCommentLikes(await createSessionClient(), userId, target);
}

export async function getOwnQuoteLikes(): Promise<readonly string[]> {
  const userId = await viewerId();
  if (userId === null) return [];
  return queryOwnQuoteLikes(await createSessionClient(), userId);
}

/** Quién mira y sus Me gusta en los comentarios del destino, en paralelo. */
export async function getCommunityViewerState(
  target: CommentTarget,
): Promise<CommunityViewerState> {
  const [viewer, likedCommentIds] = await Promise.all([
    getViewer(),
    getOwnCommentLikes(target),
  ]);
  return { viewer, likedCommentIds };
}
