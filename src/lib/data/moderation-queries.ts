/**
 * Consultas de la cola de moderación (spec 0009). Usan el cliente CON la sesión del
 * autor y sin caché: la vista `moderation_queue` (`security_invoker`) solo devuelve filas
 * al autor, y RLS de cada tabla decide el resto.
 */
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import {
  MODERATION_COLUMNS,
  toModerationItem,
} from "@/lib/data/moderation-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import { takeLimited } from "@/lib/domain/limited-list";
import {
  MODERATION_QUEUE_LIMIT,
  splitModerationQueue,
} from "@/lib/domain/moderation";
import type { ModerationQueue } from "@/lib/domain/types";

/**
 * La cola: lo oculto primero; luego más reportes y el último reporte más reciente. Pide
 * una fila de más para saber si hay más de las que se muestran.
 */
export async function queryModerationQueue(
  client: CatalogClient,
): Promise<ModerationQueue> {
  const { data, error } = await client
    .from("moderation_queue")
    .select(MODERATION_COLUMNS)
    .order("is_hidden", { ascending: false })
    .order("report_count", { ascending: false })
    .order("last_reported_at", { ascending: false, nullsFirst: false })
    .order("id")
    .limit(MODERATION_QUEUE_LIMIT + 1);
  if (error) throw new CatalogQueryError("queryModerationQueue", error);
  const items = data.map((row, index) =>
    toModerationItem(row, `moderation_queue[${index}]`),
  );
  return splitModerationQueue(takeLimited(items, MODERATION_QUEUE_LIMIT));
}

/**
 * Cuántos elementos esperan revisión (para la cabecera del Estudio). Un GET sin filas
 * (`limit(0)`) en vez de `head: true`: la respuesta HEAD no tiene cuerpo y un error
 * llegaría sin código.
 */
export async function queryModerationCount(
  client: CatalogClient,
): Promise<number> {
  const { count, error } = await client
    .from("moderation_queue")
    .select("id", { count: "exact" })
    .limit(0);
  if (error) throw new CatalogQueryError("queryModerationCount", error);
  if (count === null) {
    throw new CatalogQueryError("queryModerationCount", {
      message: "la base no devolvió el conteo",
      code: "no_count",
    });
  }
  return count;
}
