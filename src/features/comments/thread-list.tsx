import { Link } from "@/components/ui/link";
import { pluralize } from "@/lib/domain/books";
import type { LimitedList, Thread } from "@/lib/domain/types";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import type { CommentTone } from "@/features/comments/avatar-tone";
import {
  EMPTY_THREADS_MESSAGE,
  truncatedListNote,
} from "@/features/comments/comment-model";
import { NewThread } from "@/features/comments/thread-form";

const toneStyles = {
  dark: {
    item: "rounded-xl bg-night-panel p-3.5 text-snow",
    topic: "text-sm",
    meta: "text-xs text-zinc-400",
  },
  light: {
    item: "rounded-[14px] border border-stone-200 bg-white px-4 py-3.5 text-zinc-900",
    topic: "text-[15px]",
    meta: "text-[13px] text-stone-600",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

interface ThreadListProps {
  threads: LimitedList<Thread>;
  tone: CommentTone;
  /** Libro de los hilos: para enlazar cada uno y abrir uno nuevo. */
  bookSlug: string;
}

/** Hilos del libro: cada uno lleva a su página; al final, abrir uno nuevo. */
export function ThreadList({ threads, tone, bookSlug }: ThreadListProps) {
  const styles = toneStyles[tone];
  return (
    <div className="flex flex-col gap-[18px]">
      {threads.items.length === 0 ? (
        <p className={styles.meta}>{EMPTY_THREADS_MESSAGE}</p>
      ) : (
        <ul className="flex list-none flex-col gap-3 p-0">
          {threads.items.map((thread) => (
            <li key={thread.id} className={styles.item}>
              <Link
                href={routes.thread(bookSlug, thread.id)}
                className={cn(
                  "flex min-h-11 items-center font-semibold text-inherit underline-offset-2 hover:underline",
                  styles.topic,
                )}
              >
                {thread.topic}
              </Link>
              <p className={styles.meta}>
                Abierto por{" "}
                {thread.openedBy.username === null ? (
                  thread.openedBy.displayName
                ) : (
                  <Link
                    href={routes.profile(thread.openedBy.username)}
                    className="text-inherit underline-offset-2 hover:underline"
                  >
                    {thread.openedBy.displayName}
                  </Link>
                )}{" "}
                · {pluralize(thread.replyCount, "respuesta", "respuestas")}
              </p>
            </li>
          ))}
        </ul>
      )}
      {threads.hasMore && (
        <p className={styles.meta}>{truncatedListNote("threads")}</p>
      )}
      <NewThread bookSlug={bookSlug} tone={tone} />
    </div>
  );
}
