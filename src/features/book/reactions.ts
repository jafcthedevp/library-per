import type { ReactionKind } from "@/lib/domain/types";

/**
 * Texto del botón de reacción. Suma la reacción propia al total guardado y
 * solo muestra el número cuando hay al menos una.
 */
export function reactionLabel(
  kind: ReactionKind,
  storedCount: number,
  selectedByMe: boolean,
): string {
  const total = storedCount + (selectedByMe ? 1 : 0);
  return total > 0 ? `${kind} · ${total}` : kind;
}
