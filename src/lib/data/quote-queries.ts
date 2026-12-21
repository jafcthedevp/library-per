/**
 * Quotes por persona (spec 0006): los de un perfil y los de quienes sigue quien mira. Una
 * petición por función, con keyset `(created_at, id)` sobre
 * `quotes (owner_id, created_at desc)`. RLS decide lo que se ve: capítulos publicados y
 * lo oculto solo para su dueño y el autor.
 */
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import { keysetAfter } from "@/lib/data/keyset";
import {
  READER_QUOTE_COLUMNS,
  toReaderQuote,
  type ReaderQuoteRow,
} from "@/lib/data/quote-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import {
  parseQuoteCursor,
  QUOTE_PAGE_SIZE,
  toReaderQuotePage,
} from "@/lib/domain/quotes";
import { COMMUNITY_LIST_LIMIT, takeLimited } from "@/lib/domain/limited-list";
import type {
  LimitedList,
  QuoteCursor,
  ReaderQuote,
  ReaderQuotePage,
} from "@/lib/domain/types";

function assertQuoteCursor(cursor: QuoteCursor): void {
  if (parseQuoteCursor(cursor) === null) {
    throw new RangeError(
      `Cursor de Quotes inválido: ${JSON.stringify(cursor)}`,
    );
  }
}

function toReaderQuotes(rows: readonly ReaderQuoteRow[]): ReaderQuote[] {
  return rows.map((row, index) => toReaderQuote(row, `quotes[${index}]`));
}

/** Una página de los Quotes de un perfil, del más nuevo al más antiguo. */
export async function queryProfileQuotes(
  client: CatalogClient,
  ownerId: string,
  cursor: QuoteCursor | null,
): Promise<ReaderQuotePage> {
  if (cursor !== null) assertQuoteCursor(cursor);
  let query = client
    .from("quotes")
    .select(READER_QUOTE_COLUMNS)
    .eq("owner_id", ownerId);
  if (cursor !== null) {
    query = query
      .lte("created_at", cursor.createdAt)
      .or(keysetAfter(cursor.createdAt, "id", cursor.quoteId));
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(QUOTE_PAGE_SIZE + 1);
  if (error) throw new CatalogQueryError("queryProfileQuotes", error);
  return toReaderQuotePage(toReaderQuotes(data));
}

/**
 * Los Quotes de un perfil ocultos por reportes, del más nuevo al más antiguo. RLS solo los
 * da a su dueño y al autor: a los demás les llega una lista vacía.
 */
export async function queryHiddenQuotes(
  client: CatalogClient,
  ownerId: string,
): Promise<LimitedList<ReaderQuote>> {
  const { data, error } = await client
    .from("quotes")
    .select(READER_QUOTE_COLUMNS)
    .eq("owner_id", ownerId)
    .not("hidden_at", "is", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(COMMUNITY_LIST_LIMIT + 1);
  if (error) throw new CatalogQueryError("queryHiddenQuotes", error);
  return takeLimited(toReaderQuotes(data), COMMUNITY_LIST_LIMIT);
}

/**
 * Una página de los Quotes de las personas que sigue quien tiene la sesión. La función
 * `following_quotes` elige las filas; aquí se piden sus columnas y se repite el orden,
 * que un embebido no garantiza.
 */
export async function queryFollowingQuotes(
  client: CatalogClient,
  cursor: QuoteCursor | null,
): Promise<ReaderQuotePage> {
  if (cursor !== null) assertQuoteCursor(cursor);
  const { data, error } = await client
    .rpc("following_quotes", {
      p_limit: QUOTE_PAGE_SIZE + 1,
      ...(cursor === null
        ? {}
        : { p_before: cursor.createdAt, p_before_id: cursor.quoteId }),
    })
    .select(READER_QUOTE_COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw new CatalogQueryError("queryFollowingQuotes", error);
  return toReaderQuotePage(toReaderQuotes(data));
}
