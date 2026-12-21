/**
 * Lo propio de quien mira la página (spec 0003, paso 2), fuera de la caché compartida.
 * Sin sesión no hay ninguna petición: se devuelve el estado vacío.
 */
import "server-only";

import { createSessionClient } from "@/lib/auth/session-client";
import { getViewer } from "@/lib/auth/viewer";
import { queryOwnPhone } from "@/lib/data/account-queries";
import {
  queryIsFollowing,
  queryOwnProfileSettings,
} from "@/lib/data/profile-queries";
import { queryFollowingQuotes } from "@/lib/data/quote-queries";
import {
  queryOwnCommentLikes,
  queryOwnQuoteLikes,
  queryOwnReaction,
} from "@/lib/data/viewer-queries";
import {
  isUuid,
  isValidCommentTarget,
  isValidReactionTarget,
} from "@/lib/domain/identifiers";
import type {
  CommentTarget,
  CommunityViewerState,
  FollowViewerState,
  OwnProfileSettings,
  QuoteCursor,
  QuoteLikesViewerState,
  ReactionKind,
  ReactionTarget,
  ReactionViewerState,
  ReaderQuotePage,
} from "@/lib/domain/types";

/** Id del usuario con sesión, o `null` si mira como anónimo. */
async function viewerId(): Promise<string | null> {
  const viewer = await getViewer();
  return viewer.kind === "member" ? viewer.id : null;
}

/** El teléfono propio (spec 0008), o null sin sesión o sin teléfono. */
export async function getOwnPhone(): Promise<string | null> {
  const userId = await viewerId();
  if (userId === null) return null;
  return queryOwnPhone(await createSessionClient(), userId);
}

/** Lo que se edita del perfil propio (spec 0006), o null sin sesión. */
export async function getOwnProfileSettings(): Promise<OwnProfileSettings | null> {
  const userId = await viewerId();
  if (userId === null) return null;
  return queryOwnProfileSettings(await createSessionClient(), userId);
}

/** Quién mira un perfil y si lo sigue. En el propio y sin sesión no hay consulta. */
export async function getFollowViewerState(
  profileId: string,
): Promise<FollowViewerState> {
  if (!isUuid(profileId)) {
    throw new RangeError(`Id de perfil inválido: ${profileId}`);
  }
  const viewer = await getViewer();
  if (viewer.kind === "anonymous" || viewer.id === profileId) {
    return { viewer, isFollowing: false };
  }
  const isFollowing = await queryIsFollowing(
    await createSessionClient(),
    viewer.id,
    profileId,
  );
  return { viewer, isFollowing };
}

/** Una página de los Quotes de quienes sigue quien mira, o null sin sesión. */
export async function getFollowingQuotes(
  cursor: QuoteCursor | null,
): Promise<ReaderQuotePage | null> {
  if ((await viewerId()) === null) return null;
  return queryFollowingQuotes(await createSessionClient(), cursor);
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

/** Quién mira y su reacción al libro o al capítulo, en paralelo. */
export async function getReactionViewerState(
  target: ReactionTarget,
): Promise<ReactionViewerState> {
  const [viewer, reaction] = await Promise.all([
    getViewer(),
    getOwnReaction(target),
  ]);
  return { viewer, reaction };
}

/** Quién mira el feed y sus Me gusta en los Quotes, en paralelo. */
export async function getQuoteLikesViewerState(): Promise<QuoteLikesViewerState> {
  const [viewer, likedQuoteIds] = await Promise.all([
    getViewer(),
    getOwnQuoteLikes(),
  ]);
  return { viewer, likedQuoteIds };
}
