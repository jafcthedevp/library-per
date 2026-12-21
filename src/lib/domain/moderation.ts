import { isUuid } from "@/lib/domain/identifiers";
import type {
  LimitedList,
  ModerationItem,
  ModerationQueue,
  ModerationTarget,
} from "@/lib/domain/types";

/** Cuántos elementos muestra la cola de moderación como máximo (spec 0009). */
export const MODERATION_QUEUE_LIMIT = 50;

/**
 * Separa la cola en ocultos y reportados, conservando el orden en que llegó de la base
 * (lo oculto primero; dentro de cada parte, más reportes y el último reporte más reciente).
 */
export function splitModerationQueue(
  list: LimitedList<ModerationItem>,
): ModerationQueue {
  return {
    hidden: list.items.filter((item) => item.hiddenAt !== null),
    reported: list.items.filter((item) => item.hiddenAt === null),
    hasMore: list.hasMore,
  };
}

/**
 * Lee el destino de una acción de moderación desde el formulario (`kind` e `id`).
 * Devuelve `null` si no es un comentario, un hilo o un Quote con un UUID válido.
 */
export function parseModerationTarget(
  kind: string,
  id: string,
): ModerationTarget | null {
  if (!isUuid(id)) return null;
  if (kind === "comment" || kind === "thread" || kind === "quote") {
    return { kind, id };
  }
  return null;
}
