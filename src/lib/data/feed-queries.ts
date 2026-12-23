/**
 * Para ti y Este libro (spec 0007), más lo privado que los ajusta: géneros favoritos y
 * cuentas silenciadas. `feed_for_you` ordena y elige los Quotes (con `security invoker`,
 * así RLS decide lo visible); luego se piden sus columnas en una sola petición y se
 * respeta el orden de la función.
 */
import {
  CatalogQueryError,
  PUBLISHED,
  QUOTE_PAGE,
} from "@/lib/data/catalog-queries";
import { CatalogRowError } from "@/lib/data/catalog-mappers";
import { READER_COLUMNS, toReader } from "@/lib/data/community-mappers";
import { toForYouQuotes, type ForYouPage } from "@/lib/data/feed-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import {
  canRequestMore,
  FOR_YOU_PAGE_SIZE,
  FOR_YOU_SEEN_LIMIT,
  isBookCategory,
} from "@/lib/domain/for-you";
import { isQuoteId, isUuid } from "@/lib/domain/identifiers";
import { COMMUNITY_LIST_LIMIT, takeLimited } from "@/lib/domain/limited-list";
import type { BookCategory, LimitedList, Reader } from "@/lib/domain/types";

const FOR_YOU_COLUMNS = `${QUOTE_PAGE}, note` as const;

export interface ForYouRequest {
  /** Quotes ya mostrados en esta visita: no se repiten. */
  seen: readonly string[];
  /** Este libro: solo los Quotes de este libro. `null` es Para ti. */
  bookId: string | null;
}

function assertForYouRequest({ seen, bookId }: ForYouRequest): void {
  if (seen.length > FOR_YOU_SEEN_LIMIT || !seen.every(isQuoteId)) {
    throw new RangeError(
      `Quotes ya vistos inválidos (${seen.length}, tope ${FOR_YOU_SEEN_LIMIT})`,
    );
  }
  if (bookId !== null && !isUuid(bookId)) {
    throw new RangeError(`Id de libro inválido: ${bookId}`);
  }
}

/**
 * Una página de Para ti (o de Este libro) para quien hace la petición: con la sesión se
 * personaliza; sin ella es igual para todos. Se pide un Quote de más para saber si hay
 * otra página sin contar.
 */
export async function queryForYou(
  client: CatalogClient,
  request: ForYouRequest,
): Promise<ForYouPage> {
  assertForYouRequest(request);
  const { data: ranks, error } = await client.rpc("feed_for_you", {
    p_limit: FOR_YOU_PAGE_SIZE + 1,
    p_exclude: [...request.seen],
    ...(request.bookId === null ? {} : { p_book_id: request.bookId }),
  });
  if (error) throw new CatalogQueryError("queryForYou", error);

  const shown = ranks.slice(0, FOR_YOU_PAGE_SIZE);
  if (shown.length === 0) return { items: [], hasMore: false };

  const { data: rows, error: rowsError } = await client
    .from("quotes")
    .select(FOR_YOU_COLUMNS)
    .in(
      "id",
      shown.map((rank) => rank.quote_id),
    )
    .eq("chapter.status", PUBLISHED);
  if (rowsError) throw new CatalogQueryError("queryForYou", rowsError);

  return {
    items: toForYouQuotes(shown, rows),
    hasMore: canRequestMore(
      request.seen.length + shown.length,
      ranks.length > FOR_YOU_PAGE_SIZE,
    ),
  };
}

/** Los géneros favoritos propios; vacío si nunca eligió (o sin sesión, por RLS). */
export async function queryOwnFavoriteCategories(
  client: CatalogClient,
  userId: string,
): Promise<readonly BookCategory[]> {
  const { data, error } = await client
    .from("reader_preferences")
    .select("favorite_categories")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryOwnFavoriteCategories", error);
  if (data === null) return [];
  return data.favorite_categories.map((value, index) => {
    if (!isBookCategory(value)) {
      throw new CatalogRowError(
        `reader_preferences.favorite_categories[${index}]`,
        `categoría desconocida: ${value}`,
      );
    }
    return value;
  });
}

/** Resultado de una consulta de "¿hay alguna fila?". */
interface AnyRowResult {
  data: readonly unknown[] | null;
  error: { message: string; code: string } | null;
}

function hasAnyRow(result: AnyRowResult): boolean {
  if (result.error) {
    throw new CatalogQueryError("queryHasFeedSignals", result.error);
  }
  return (result.data ?? []).length > 0;
}

/**
 * Si quien tiene la sesión ya le dio algo a Para ti: un Me gusta, una reacción, alguien
 * a quien sigue o un género favorito. Consultas de una fila, en paralelo y por índices
 * que empiezan por su id; solo se piden cuando la primera página no lo dice.
 */
export async function queryHasFeedSignals(
  client: CatalogClient,
  userId: string,
): Promise<boolean> {
  const [likes, reactions, follows, favorites] = await Promise.all([
    client
      .from("quote_likes")
      .select("quote_id")
      .eq("user_id", userId)
      .limit(1),
    client.from("reactions").select("id").eq("user_id", userId).limit(1),
    client
      .from("follows")
      .select("followee_id")
      .eq("follower_id", userId)
      .limit(1),
    queryOwnFavoriteCategories(client, userId),
  ]);
  return (
    hasAnyRow(likes) ||
    hasAnyRow(reactions) ||
    hasAnyRow(follows) ||
    favorites.length > 0
  );
}

/** Las cuentas que silenció quien tiene la sesión, la más reciente primero. */
export async function queryMutedAccounts(
  client: CatalogClient,
  userId: string,
): Promise<LimitedList<Reader>> {
  const { data, error } = await client
    .from("muted_accounts")
    .select(`muted:profiles!muted_accounts_muted_id_fkey(${READER_COLUMNS})`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("muted_id")
    .limit(COMMUNITY_LIST_LIMIT + 1);
  if (error) throw new CatalogQueryError("queryMutedAccounts", error);
  return takeLimited(
    data.map((row, index) => toReader(row.muted, `muted[${index}]`)),
    COMMUNITY_LIST_LIMIT,
  );
}
