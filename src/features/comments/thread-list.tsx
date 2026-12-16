import { pluralize } from "@/lib/domain/books";
import type { Thread } from "@/lib/domain/types";
import { cn } from "@/lib/cn";
import type { CommentTone } from "@/features/comments/comment-item";

const toneStyles = {
  dark: {
    item: "rounded-xl bg-night-panel p-3.5",
    topic: "text-sm",
    meta: "text-xs text-zinc-400",
    newThread: "min-h-11 border-zinc-600 text-snow",
  },
  light: {
    item: "rounded-[14px] border border-stone-200 bg-white px-4 py-3.5",
    topic: "text-[15px]",
    meta: "text-[13px] text-stone-600",
    newThread: "min-h-12 border-stone-400 text-zinc-900",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

interface ThreadListProps {
  threads: readonly Thread[];
  tone: CommentTone;
}

/**
 * Lista de hilos. Abrir un hilo y crear uno nuevo quedan deshabilitados hasta
 * que existan en Supabase (docs/specs/0002-modelo-de-datos.md).
 */
export function ThreadList({ threads, tone }: ThreadListProps) {
  const styles = toneStyles[tone];
  return (
    <div className="flex flex-col gap-[18px]">
      {threads.length === 0 ? (
        <p className={styles.meta}>Todavía no hay hilos. Abre el primero.</p>
      ) : (
        <ul className="flex list-none flex-col gap-3 p-0">
          {threads.map((thread) => (
            <li key={thread.id} className={styles.item}>
              <p className={cn("font-semibold", styles.topic)}>
                {thread.topic}
              </p>
              <p className={cn("mt-1", styles.meta)}>
                Abierto por {thread.openedBy.displayName} ·{" "}
                {pluralize(thread.replyCount, "respuesta", "respuestas")}
              </p>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled
        title="Disponible pronto"
        className={cn(
          "cursor-not-allowed rounded-full border border-dashed bg-transparent text-sm font-medium",
          styles.newThread,
        )}
      >
        Abrir un hilo nuevo
      </button>
    </div>
  );
}
