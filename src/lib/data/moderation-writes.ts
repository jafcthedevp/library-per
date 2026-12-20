/**
 * Escrituras de la cola de moderación (spec 0009). Cliente CON la sesión del autor: la
 * política "reportes: el autor los borra al resolver" decide. Volver a mostrar usa
 * `unhideComment` / `unhideThread` y borrar, `deleteComment` / `deleteThread`. No lanzan
 * por errores de la base: los devuelven para que la Server Action los traduzca.
 */
import type { WriteResult } from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import type { ModerationTarget } from "@/lib/domain/types";

/** Borra los reportes de un comentario o un hilo y devuelve cuántos borró. */
export async function dismissReports(
  client: CatalogClient,
  target: ModerationTarget,
): Promise<WriteResult<number>> {
  const column = target.kind === "comment" ? "comment_id" : "thread_id";
  const { data, error } = await client
    .from("reports")
    .delete()
    .eq(column, target.id)
    .select("id");
  if (error) return { ok: false, error };
  return { ok: true, value: data.length };
}
