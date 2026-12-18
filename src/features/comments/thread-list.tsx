import { pluralize } from "@/lib/domain/books";
import type { LimitedList, Thread } from "@/lib/domain/types";
import { cn } from "@/lib/cn";
import type { CommentTone } from "@/features/comments/comment-item";
import {
  COMING_SOON,
  EMPTY_THREADS_MESSAGE,
  truncatedListNote,
} from "@/features/comments/comment-model";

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
  threads: LimitedList<Thread>;
  tone: CommentTone;
}

/**
 * Lista de hilos del libro. Abrir un hilo y crear uno nuevo quedan deshabilitados
 * hasta que exista el inicio de sesión (spec 0003).
 */
export function ThreadList({ threads, tone }: ThreadListProps) {
  const styles = toneStyles[tone];
  return (
    <div className="flex flex-col gap-[18px]">
      {threads.items.length === 0 ? (
        <p className={styles.meta}>{EMPTY_THREADS_MESSAGE}</p>
      ) : (
        <ul className="flex list-none flex-col gap-3 p-0">
          {threads.items.map((thread) => (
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
      {threads.hasMore && (
        <p className={styles.meta}>{truncatedListNote("threads")}</p>
      )}
      <button
        type="button"
        disabled
        title={COMING_SOON}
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
