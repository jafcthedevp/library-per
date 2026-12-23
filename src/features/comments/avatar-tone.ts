/** Superficie donde se muestra un comentario, un hilo o una persona. */
import type { Reader } from "@/lib/domain/types";

export type CommentTone = "dark" | "light";

const PALETTE = [
  "bg-avatar-wine text-snow",
  "bg-avatar-teal text-snow",
] as const;

/** Color estable por lector: el mismo lector siempre tiene el mismo avatar. */
export function avatarToneFor(reader: Reader): string {
  if (reader.isAuthor) return "bg-fg text-canvas";
  const hash = [...reader.id].reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0,
  );
  return PALETTE[hash % PALETTE.length] ?? PALETTE[0];
}
