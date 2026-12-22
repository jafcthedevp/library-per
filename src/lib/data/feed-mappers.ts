/**
 * Convierte lo que devuelve Para ti (spec 0007) en tipos del dominio: el motivo de cada
 * Quote y el Quote con su contexto. Funciones puras; una fila inválida lanza
 * `CatalogRowError` con su ruta, nunca se descarta en silencio.
 */
import {
  CatalogRowError,
  toQuotePageContext,
  type QuotePageContext,
  type QuotePageRow,
} from "@/lib/data/catalog-mappers";
import { isBookCategory } from "@/lib/domain/for-you";
import type { BookCategory, FeedReason } from "@/lib/domain/types";

/**
 * Una fila de `feed_for_you`. Los tipos generados dicen que `reason_detail` nunca es nulo,
 * pero la función devuelve `null` en los motivos sin detalle.
 */
export interface ForYouRankRow {
  quote_id: string;
  reason: string;
  reason_detail: string | null;
}

export interface ForYouQuoteRow extends QuotePageRow {
  note: string | null;
}

/** Un Quote de Para ti o de Este libro: su contexto, la nota de su dueño y su motivo. */
export interface ForYouQuote extends QuotePageContext {
  /** Comentario de quien lo publicó; `null` si no escribió ninguno. */
  note: string | null;
  reason: FeedReason;
}

/** Una página de Para ti; `hasMore` dice si se puede pedir la siguiente. */
export interface ForYouPage {
  items: readonly ForYouQuote[];
  hasMore: boolean;
}

function detail(row: ForYouRankRow, path: string): string {
  if (row.reason_detail === null || row.reason_detail === "") {
    throw new CatalogRowError(
      `${path}.reason_detail`,
      `el motivo ${row.reason} necesita detalle`,
    );
  }
  return row.reason_detail;
}

function category(row: ForYouRankRow, path: string): BookCategory {
  const value = detail(row, path);
  if (!isBookCategory(value)) {
    throw new CatalogRowError(
      `${path}.reason_detail`,
      `categoría desconocida: ${value}`,
    );
  }
  return value;
}

export function toFeedReason(row: ForYouRankRow, path = "rank"): FeedReason {
  switch (row.reason) {
    case "following":
      return { kind: "following", username: detail(row, path) };
    case "liked_by":
      return { kind: "liked-by", username: detail(row, path) };
    case "category":
      return { kind: "category", category: category(row, path) };
    case "featured":
    case "popular":
    case "new":
    case "discover":
      return { kind: row.reason };
    default:
      throw new CatalogRowError(
        `${path}.reason`,
        `motivo desconocido: ${row.reason}`,
      );
  }
}

/**
 * Une el orden y los motivos de `feed_for_you` con los Quotes pedidos aparte. Un Quote que
 * ya no llega en la segunda petición (se ocultó o se borró entre las dos) se salta: es un
 * cambio legítimo de la base, no una fila inválida.
 */
export function toForYouQuotes(
  ranks: readonly ForYouRankRow[],
  rows: readonly ForYouQuoteRow[],
): ForYouQuote[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ranks.flatMap((rank, index) => {
    const row = byId.get(rank.quote_id);
    if (row === undefined) return [];
    const path = `quotes[${index}]`;
    return [
      {
        ...toQuotePageContext(row, path),
        note: row.note,
        reason: toFeedReason(rank, `ranks[${index}]`),
      },
    ];
  });
}
