import type { ReactionKind } from "@/lib/domain/types";

/** Texto del botón de reacción: el número solo aparece si hay al menos una. */
export function reactionLabel(kind: ReactionKind, count: number): string {
  return count > 0 ? `${kind} · ${count}` : kind;
}
