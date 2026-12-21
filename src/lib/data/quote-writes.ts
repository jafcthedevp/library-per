/**
 * Escrituras de Quotes (spec 0006). Cliente CON la sesión: la función `publish_quote`, RLS
 * y los triggers deciden (con `@usuario`, fragmento del capítulo publicado, sin repetir,
 * límites; borra el dueño o el autor; no se reporta lo propio). No lanzan por errores de
 * la base: los devuelven. Cambiar o borrar devuelve de quién era el Quote y si estaba en
 * el feed, para refrescar la caché de esos lugares.
 */
import {
  resolveChapterId,
  TARGET_UNAVAILABLE,
  type WriteResult,
} from "@/lib/data/community-writes";
import type { Tables } from "@/lib/data/database.types";
import type { CatalogClient } from "@/lib/data/supabase";
import { isQuoteId } from "@/lib/domain/identifiers";
import type { QuoteColor } from "@/lib/domain/types";

export interface NewQuote {
  bookSlug: string;
  chapterNumber: number;
  text: string;
  color: QuoteColor;
  note: string | null;
}

/** Publica un Quote a nombre de quien tiene la sesión y devuelve su id. */
export async function publishQuote(
  client: CatalogClient,
  quote: NewQuote,
): Promise<WriteResult<string>> {
  const chapter = await resolveChapterId(
    client,
    quote.bookSlug,
    quote.chapterNumber,
  );
  if (!chapter.ok) return chapter;
  if (chapter.value === null) return { ok: false, error: TARGET_UNAVAILABLE };

  const { data, error } = await client.rpc("publish_quote", {
    p_chapter_id: chapter.value,
    p_text: quote.text,
    p_color: quote.color,
    ...(quote.note === null ? {} : { p_note: quote.note }),
  });
  if (error) return { ok: false, error };
  if (!isQuoteId(data)) {
    return {
      ok: false,
      error: {
        code: "jf_unexpected_result",
        message: "publish_quote: respuesta inesperada",
      },
    };
  }
  return { ok: true, value: data };
}

/** Lo que dice qué cachés muestran un Quote. */
const QUOTE_PLACE = "id, owner_id, feed_position";

type QuotePlaceRow = Pick<
  Tables<"quotes">,
  "id" | "owner_id" | "feed_position"
>;

/**
 * Resultado de cambiar un Quote: `missing` si no afectó a ninguna fila (no existe o los
 * permisos lo impiden); si cambió, dónde se veía.
 */
export type QuoteChange =
  | { kind: "missing" }
  | { kind: "changed"; quoteId: string; ownerId: string; inFeed: boolean };

function toQuoteChange(rows: readonly QuotePlaceRow[]): QuoteChange {
  const [row] = rows;
  return row === undefined
    ? { kind: "missing" }
    : {
        kind: "changed",
        quoteId: row.id,
        ownerId: row.owner_id,
        inFeed: row.feed_position !== null,
      };
}

/**
 * Borra un Quote (su dueño, quien gestiona el libro o, si es de un lector, el autor); la
 * base borra en cascada sus Me gusta, comentarios y reportes.
 */
export async function deleteQuote(
  client: CatalogClient,
  quoteId: string,
): Promise<WriteResult<QuoteChange>> {
  const { data, error } = await client
    .from("quotes")
    .delete()
    .eq("id", quoteId)
    .select(QUOTE_PLACE);
  if (error) return { ok: false, error };
  return { ok: true, value: toQuoteChange(data) };
}

/**
 * Vuelve a mostrar un Quote oculto (RLS: solo el autor). La cola de moderación (spec 0009)
 * borra antes sus reportes.
 */
export async function unhideQuote(
  client: CatalogClient,
  quoteId: string,
): Promise<WriteResult<QuoteChange>> {
  const { data, error } = await client
    .from("quotes")
    .update({ hidden_at: null })
    .eq("id", quoteId)
    .not("hidden_at", "is", null)
    .select(QUOTE_PLACE);
  if (error) return { ok: false, error };
  return { ok: true, value: toQuoteChange(data) };
}

/**
 * Reporta un Quote a nombre del usuario. Los lectores no pueden leer reportes ni el Quote
 * si este reporte lo oculta, así que dónde se veía se lee antes.
 */
export async function insertQuoteReport(
  client: CatalogClient,
  quoteId: string,
): Promise<WriteResult<QuoteChange>> {
  const { data, error } = await client
    .from("quotes")
    .select(QUOTE_PLACE)
    .eq("id", quoteId)
    .maybeSingle();
  if (error) return { ok: false, error };
  if (data === null) return { ok: true, value: { kind: "missing" } };

  const { error: reportError } = await client
    .from("reports")
    .insert({ quote_id: quoteId });
  if (reportError) return { ok: false, error: reportError };
  return { ok: true, value: toQuoteChange([data]) };
}
