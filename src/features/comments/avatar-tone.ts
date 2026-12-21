/** Superficie donde se muestra un comentario, un hilo o una persona. */
import type { Reader } from "@/lib/domain/types";

export type CommentTone = "dark" | "light";

const avatarTones = {
  dark: {
    palette: ["bg-avatar-wine text-snow", "bg-avatar-teal text-snow"],
    author: "bg-snow text-night",
  },
  light: {
    palette: [
      "bg-avatar-rose text-zinc-900",
      "bg-avatar-sky text-zinc-900",
      "bg-avatar-lilac text-zinc-900",
    ],
    author: "bg-zinc-900 text-white",
  },
} as const;

/** Color estable por lector: el mismo lector siempre tiene el mismo avatar. */
export function avatarToneFor(reader: Reader, tone: CommentTone): string {
  const { palette, author } = avatarTones[tone];
  if (reader.isAuthor) return author;
  const hash = [...reader.id].reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0,
  );
  return palette[hash % palette.length] ?? palette[0];
}
