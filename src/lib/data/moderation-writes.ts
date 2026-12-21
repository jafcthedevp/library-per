/**
 * Escrituras de la cola de moderación (spec 0009). Cliente CON la sesión del autor: la
 * política "reportes: el autor los borra al resolver" decide. Volver a mostrar usa
 * `unhideComment` / `unhideThread` / `unhideQuote` y borrar, `deleteComment` /
 * `deleteThread` / `deleteQuote`. No lanzan por errores de la base: los devuelven para
 * que la Server Action los traduzca.
 */
import type { WriteResult } from "@/lib/data/community-writes";
import type { CatalogClient } from "@/lib/data/supabase";
import type { ModerationTarget } from "@/lib/domain/types";

const TARGET_COLUMN = {
  comment: "comment_id",
  thread: "thread_id",
  quote: "quote_id",
} as const satisfies Record<ModerationTarget["kind"], string>;

/** Borra los reportes de un comentario, un hilo o un Quote y devuelve cuántos borró. */
export async function dismissReports(
  client: CatalogClient,
  target: ModerationTarget,
): Promise<WriteResult<number>> {
  const { data, error } = await client
    .from("reports")
    .delete()
    .eq(TARGET_COLUMN[target.kind], target.id)
    .select("id");
  if (error) return { ok: false, error };
  return { ok: true, value: data.length };
}
