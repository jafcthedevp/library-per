/**
 * Lo propio de quien mira la página (spec 0003, paso 2), fuera de la caché compartida.
 * Sin sesión no hay ninguna petición: se devuelve el estado vacío.
 */
import "server-only";

import { createSessionClient } from "@/lib/auth/session-client";
import { getViewer } from "@/lib/auth/viewer";
import { queryOwnPhone } from "@/lib/data/account-queries";
import { getForYouForEveryone } from "@/lib/data/catalog";
import type { QuotePageContext } from "@/lib/data/catalog-mappers";
import type { ForYouPage } from "@/lib/data/feed-mappers";
import {
  queryForYou,
  queryHasFeedSignals,
  queryMutedAccounts,
  queryOwnFavoriteCategories,
  type ForYouRequest,
} from "@/lib/data/feed-queries";
import { queryQuoteById } from "@/lib/data/catalog-queries";
import {
  queryFollowsAnyone,
  queryIsFollowing,
  queryOwnProfileSettings,
} from "@/lib/data/profile-queries";
import {
  queryFollowingQuotes,
  queryHiddenQuotes,
} from "@/lib/data/quote-queries";
import {
  queryOwnCommentLikes,
  queryOwnQuoteLikes,
  queryOwnReaction,
} from "@/lib/data/viewer-queries";
import { hasPersonalReason } from "@/lib/domain/for-you";
import {
  isQuoteId,
  isUuid,
  isValidCommentTarget,
  isValidReactionTarget,
} from "@/lib/domain/identifiers";
import type {
  BookCategory,
  CommentTarget,
  CommunityViewerState,
  FollowingFeed,
  FollowViewerState,
  LimitedList,
  OwnProfileSettings,
  QuoteLikesViewerState,
  ReactionKind,
  ReactionTarget,
  ReactionViewerState,
  Reader,
  ReaderQuote,
  Viewer,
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

/** Los géneros favoritos de quien tiene la sesión; `null` sin sesión. */
export async function getOwnFavoriteCategories(): Promise<
  readonly BookCategory[] | null
> {
  const userId = await viewerId();
  if (userId === null) return null;
  return queryOwnFavoriteCategories(await createSessionClient(), userId);
}

/** Las cuentas que silenció quien tiene la sesión; `null` sin sesión. */
export async function getOwnMutedAccounts(): Promise<LimitedList<Reader> | null> {
  const userId = await viewerId();
  if (userId === null) return null;
  return queryMutedAccounts(await createSessionClient(), userId);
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

/** Una página de Para ti o de Este libro con quién mira y sus Me gusta en ella. */
export interface ForYouLoad {
  viewer: Viewer;
  page: ForYouPage;
  likedQuoteIds: readonly string[];
  /** Con sesión y sin ninguna señal, en la primera página: invitar a elegir géneros. */
  inviteToPickGenres: boolean;
}

/**
 * Una página de Para ti (o de Este libro) para quien mira (spec 0007). Sin sesión, la
 * primera de Para ti sale de la caché compartida; con sesión se calcula para esa persona.
 */
export async function getForYouPage(
  request: ForYouRequest,
): Promise<ForYouLoad> {
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") {
    const page =
      request.seen.length === 0 && request.bookId === null
        ? await getForYouForEveryone()
        : await queryForYou(await createSessionClient(), request);
    return { viewer, page, likedQuoteIds: [], inviteToPickGenres: false };
  }
  const client = await createSessionClient();
  const page = await queryForYou(client, request);
  const isFirstPage = request.seen.length === 0 && request.bookId === null;
  const [likedQuoteIds, inviteToPickGenres] = await Promise.all([
    queryOwnQuoteLikes(
      client,
      viewer.id,
      page.items.map((item) => item.quote.id),
    ),
    isFirstPage && !hasPersonalReason(page.items.map((item) => item.reason))
      ? queryHasFeedSignals(client, viewer.id).then((has) => !has)
      : Promise.resolve(false),
  ]);
  return { viewer, page, likedQuoteIds, inviteToPickGenres };
}

/** Lo primero que muestra Siguiendo: los Quotes de quienes sigue quien mira. */
export async function getFollowingFeed(): Promise<FollowingFeed> {
  const userId = await viewerId();
  if (userId === null) return { kind: "anonymous" };
  const client = await createSessionClient();
  const page = await queryFollowingQuotes(client, null);
  if (page.items.length === 0 && !(await queryFollowsAnyone(client, userId))) {
    return { kind: "follows-nobody" };
  }
  return { kind: "quotes", page };
}

/**
 * Los Quotes de un perfil ocultos por reportes: solo los ven su dueño y el autor. Para los
 * demás no hay consulta.
 */
export async function getHiddenQuotes(
  profileId: string,
): Promise<LimitedList<ReaderQuote>> {
  if (!isUuid(profileId)) {
    throw new RangeError(`Id de perfil inválido: ${profileId}`);
  }
  const viewer = await getViewer();
  if (
    viewer.kind === "anonymous" ||
    (viewer.id !== profileId && !viewer.isAuthor)
  ) {
    return { items: [], hasMore: false };
  }
  return queryHiddenQuotes(await createSessionClient(), profileId);
}

/**
 * Un Quote que el anónimo no encuentra, leído con la sesión: su dueño y el autor siguen
 * viendo el oculto por reportes. `null` para los demás.
 */
export async function getHiddenQuote(
  id: string,
): Promise<QuotePageContext | null> {
  if (!isQuoteId(id) || (await viewerId()) === null) return null;
  return queryQuoteById(await createSessionClient(), id);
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

async function getOwnQuoteLikes(
  quoteIds: readonly string[],
): Promise<readonly string[]> {
  const userId = await viewerId();
  if (userId === null) return [];
  return queryOwnQuoteLikes(await createSessionClient(), userId, quoteIds);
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

/** Quién mira una página de Quotes de lectores y sus Me gusta en ellos. */
export async function getQuoteLikesViewerState(
  quoteIds: readonly string[],
): Promise<QuoteLikesViewerState> {
  const [viewer, likedQuoteIds] = await Promise.all([
    getViewer(),
    getOwnQuoteLikes(quoteIds),
  ]);
  return { viewer, likedQuoteIds };
}
