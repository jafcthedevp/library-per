"use server";

/**
 * Server Actions de los Quotes (specs 0003 y 0006): Me gusta, borrar, reportar y cargar
 * más de una lista. Validan en el servidor, vuelven a leer la sesión y refrescan la caché
 * de los lugares donde se ve cada Quote.
 */
import { refresh, updateTag } from "next/cache";

import { profileTag } from "@/lib/data/cache-tags";
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import { getForYouPage } from "@/lib/data/viewer-state";
import type { WriteResult } from "@/lib/data/community-writes";
import { getProfileQuotes } from "@/lib/data/profiles";
import { queryFollowingQuotes } from "@/lib/data/quote-queries";
import {
  deleteQuote,
  insertQuoteReport,
  type QuoteChange,
} from "@/lib/data/quote-writes";
import { writeQuoteLike } from "@/lib/data/reaction-writes";
import { queryOwnQuoteLikes } from "@/lib/data/viewer-queries";
import { parseSeenIds } from "@/lib/domain/for-you";
import { isQuoteId, isUuid } from "@/lib/domain/identifiers";
import { parseQuoteCursor } from "@/lib/domain/quotes";
import type { ReaderQuotePage } from "@/lib/domain/types";
import {
  failureMessage,
  readSession,
  sessionMessage,
  type Session,
} from "@/features/comments/action-session";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import {
  COMMUNITY_MESSAGES,
  type CommunityOperation,
} from "@/features/comments/community-errors";
import { refreshQuote } from "@/features/quotes/quote-cache";
import {
  FEED_LOAD_FAILED,
  toFeedItem,
  type FeedPageResult,
} from "@/features/quotes/quote-feed-model";
import {
  QUOTE_LIST_FAILED,
  type QuotePageResult,
} from "@/features/quotes/reader-quote-model";

type MemberSession = Extract<Session, { status: "member" }>;

/** Lee un id de Quote que llega del cliente; `null` si no es un UUID. */
function quoteIdFrom(value: unknown): string | null {
  return typeof value === "string" && isQuoteId(value) ? value : null;
}

/** Marca (`liked = true`) o quita el Me gusta de quien mira en un Quote. */
export async function toggleQuoteLike(
  rawQuoteId: unknown,
  liked: unknown,
): Promise<CommunityActionResult> {
  const quoteId = quoteIdFrom(rawQuoteId);
  if (quoteId === null || typeof liked !== "boolean") {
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
  // El perfil de su dueño muestra el número; el feed y Siguiendo no están en caché con él.
  if (result.value !== null) updateTag(profileTag(result.value));
  refresh();
  return { ok: true };
}

/** Aplica un cambio a un Quote y refresca los lugares donde se veía. */
async function applyQuoteChange(
  operation: string,
  kind: CommunityOperation,
  rawQuoteId: unknown,
  change: (
    session: MemberSession,
    quoteId: string,
  ) => Promise<WriteResult<QuoteChange>>,
): Promise<CommunityActionResult> {
  const quoteId = quoteIdFrom(rawQuoteId);
  if (quoteId === null) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession(operation);
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  const result = await change(session, quoteId);
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage(operation, result.error, kind),
    };
  }
  if (result.value.kind === "missing") {
    return { ok: false, message: COMMUNITY_MESSAGES.goneOrNotAllowed };
  }
  refreshQuote(result.value);
  // Siguiendo y los ocultos se leen con la sesión, fuera de la caché.
  refresh();
  return { ok: true };
}

/** Borra un Quote propio o, siendo autor, el de un lector (con sus comentarios). */
export async function removeQuote(
  quoteId: unknown,
): Promise<CommunityActionResult> {
  return applyQuoteChange("removeQuote", "write", quoteId, (session, id) =>
    deleteQuote(session.client, id),
  );
}

/** Reporta un Quote ajeno; con 3 reportes distintos la base lo oculta. */
export async function reportQuote(
  quoteId: unknown,
): Promise<CommunityActionResult> {
  return applyQuoteChange("reportQuote", "report", quoteId, (session, id) =>
    insertQuoteReport(session.client, id),
  );
}

/** Añade a una página los Me gusta de quien mira; un fallo de la base se explica. */
async function loadPage(
  session: Session,
  readPage: () => Promise<ReaderQuotePage>,
): Promise<QuotePageResult> {
  try {
    const page = await readPage();
    const likedQuoteIds =
      session.status === "member"
        ? await queryOwnQuoteLikes(
            session.client,
            session.userId,
            page.items.map((quote) => quote.id),
          )
        : [];
    return { ok: true, page, likedQuoteIds };
  } catch (error) {
    if (!(error instanceof CatalogQueryError)) throw error;
    console.error("[quotes] no se pudo cargar la lista", error.message);
    return { ok: false, message: QUOTE_LIST_FAILED };
  }
}

/** La página siguiente de los Quotes de un perfil. Es pública: no necesita sesión. */
export async function loadProfileQuotes(
  profileId: unknown,
  rawCursor: unknown,
): Promise<QuotePageResult> {
  const cursor = parseQuoteCursor(rawCursor);
  if (typeof profileId !== "string" || !isUuid(profileId) || cursor === null) {
    return { ok: false, message: QUOTE_LIST_FAILED };
  }
  const session = await readSession("loadProfileQuotes");
  // Sin saber quién mira, los Me gusta propios saldrían sin marcar.
  if (session.status === "unavailable") {
    return { ok: false, message: QUOTE_LIST_FAILED };
  }
  return loadPage(session, () => getProfileQuotes(profileId, cursor));
}

/** La página siguiente de Siguiendo, de quienes sigue quien tiene la sesión. */
export async function loadFollowingQuotes(
  rawCursor: unknown,
): Promise<QuotePageResult> {
  const cursor = parseQuoteCursor(rawCursor);
  if (cursor === null) return { ok: false, message: QUOTE_LIST_FAILED };
  const session = await readSession("loadFollowingQuotes");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  return loadPage(session, () => queryFollowingQuotes(session.client, cursor));
}

/**
 * La página siguiente de Para ti (`bookId` null) o de Este libro, sin los Quotes ya vistos
 * (spec 0007). Sirve con y sin sesión: la base personaliza solo si hay sesión.
 */
export async function loadForYouQuotes(
  rawSeen: unknown,
  rawBookId: unknown,
): Promise<FeedPageResult> {
  const seen = parseSeenIds(rawSeen);
  const validBook =
    rawBookId === null || (typeof rawBookId === "string" && isUuid(rawBookId));
  if (seen === null || !validBook) {
    return { ok: false, message: FEED_LOAD_FAILED };
  }
  const bookId = typeof rawBookId === "string" ? rawBookId : null;
  try {
    const { page, likedQuoteIds } = await getForYouPage({ seen, bookId });
    return {
      ok: true,
      page: { items: page.items.map(toFeedItem), hasMore: page.hasMore },
      likedQuoteIds,
    };
  } catch (error) {
    if (!(error instanceof CatalogQueryError)) throw error;
    console.error("[quotes] no se pudo cargar Para ti", error.message);
    return { ok: false, message: FEED_LOAD_FAILED };
  }
}
