import type { ReactionCounts, ReactionKind } from "@/lib/domain/types";

/** Texto del botón de reacción: el número solo aparece si hay al menos una. */
export function reactionLabel(kind: ReactionKind, count: number): string {
  return count > 0 ? `${kind} · ${count}` : kind;
}

/** La reacción tras pulsar `pressed`: pulsar la marcada la quita; otra la sustituye. */
export function nextReaction(
  current: ReactionKind | null,
  pressed: ReactionKind,
): ReactionKind | null {
  return current === pressed ? null : pressed;
}

/**
 * Recuento que se muestra mientras la reacción `shown` aún no está guardada. `counts`
 * viene de la base y ya incluye la reacción `confirmed` de quien mira.
 */
export function reactionCountsShown(
  counts: ReactionCounts,
  confirmed: ReactionKind | null,
  shown: ReactionKind | null,
): ReactionCounts {
  if (confirmed === shown) return counts;
  const result: Record<ReactionKind, number> = { ...counts };
  if (confirmed !== null)
    result[confirmed] = Math.max(0, result[confirmed] - 1);
  if (shown !== null) result[shown] += 1;
  return result;
}
